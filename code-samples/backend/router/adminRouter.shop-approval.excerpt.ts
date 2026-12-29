// Excerpt from backend/router/adminRouter.ts (1,897 lines): the route that moves a shop application
// through review. Imports and the other admin routes are left out, so this file does not run alone.
// Nine lines here are by a teammate: loading the current approval, keeping old notes, and sending the entrance fee email.

// Update shop approval stage / status
adminRouter.patch("/approvals/shops/:id/stage", async (req, res) => {
  try {
    const approvalId = Number(req.params.id);
    const { stage, status, adminNotes } = req.body;

    if (!approvalId || isNaN(approvalId)) {
      return res.status(400).json({ error: "Invalid approval ID" });
    }

    if (![1, 2, 3].includes(stage)) {
      return res.status(400).json({ error: "Stage must be 1, 2, or 3" });
    }

    if (!["incoming", "processing", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ error: "Invalid status" });
    }

    const reviewerId = req.user?.id;

    const [current] = await db
      .select()
      .from(shopApprovals)
      .where(eq(shopApprovals.approvalId, approvalId));
    if (!current) {
      return res.status(404).json({ error: "Shop approval not found" });
    }
    // step 3 needs a confirmed entrance fee backed by a real slip file (approving that payment also approves the shop)
    if (status === "approved") {
      const blocker = await entranceApprovalBlocker(current.shopId);
      if (blocker) return res.status(409).json({ error: blocker });
    }

    const result = await db.transaction(async (tx) => {
      // Find approval record
      const [approval] = await tx
        .select()
        .from(shopApprovals)
        .where(eq(shopApprovals.approvalId, approvalId));

      if (!approval) {
        return null;
      }

      // Update approval record
      const [updatedApproval] = await tx
        .update(shopApprovals)
        .set({
          currentStage: stage,
          status: status,
          adminNotes:
            adminNotes !== undefined ? adminNotes : approval.adminNotes,
          reviewedBy: reviewerId ?? approval.reviewedBy,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(shopApprovals.approvalId, approvalId))
        .returning();

      // Find shop to get ownerId
      const [shop] = await tx
        .select()
        .from(shops)
        .where(eq(shops.shopId, approval.shopId));

      if (shop) {
        if (status === "approved") {
          // 1. Update shop status to approved
          await tx
            .update(shops)
            .set({ shopStatus: "approved", updatedAt: new Date() })
            .where(eq(shops.shopId, shop.shopId));

          // 2. Promote owner role from 'general' to 'shop_owner'
          await tx
            .update(users)
            .set({ role: "shop_owner", updatedAt: new Date() })
            .where(eq(users.id, shop.ownerId));
        } else if (status === "rejected") {
          await tx
            .update(shops)
            .set({ shopStatus: "rejected", updatedAt: new Date() })
            .where(eq(shops.shopId, shop.shopId));
        } else if (status === "processing" || status === "incoming") {
          await tx
            .update(shops)
            .set({ shopStatus: "pending", updatedAt: new Date() })
            .where(eq(shops.shopId, shop.shopId));
        }
      }

      return updatedApproval;
    });

    if (!result) {
      return res.status(404).json({ error: "Shop approval not found" });
    }

    // review passed -> ask the applicant to pay the entrance fee
    if (status === "processing" && current.status !== "processing") {
      notifyEntranceFeeRequested(current.shopId).catch((err) =>
        console.error("entrance fee email failed:", err),
      );
    }

    return res.status(200).json({
      success: true,
      message: `Shop approval updated to stage ${stage} (${status})`,
      approval: result,
    });
  } catch (error) {
    console.error("PATCH /admin/approvals/shops/:id/stage error:", error);
    return res.status(500).json({ error: "Failed to update shop approval" });
  }
});
