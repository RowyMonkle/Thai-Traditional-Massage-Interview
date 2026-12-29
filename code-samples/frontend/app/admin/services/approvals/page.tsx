"use client";

import { useState } from "react";
import { useLang } from "@/context/LanguageContext";
import { api, type ServiceApprovalItem } from "@/lib/api";
import {
  DetailDrawer,
  ErrorState,
  InfoRows,
  LoadingState,
  PIPELINE,
  PipelineCard,
  PipelineCol,
  PipelineGrid,
  PipelineLayout,
  PipelineStepNav,
  StageBadge,
  errorMessage,
  formatDate,
  pipelineSteps,
  stageBody,
  toStage,
  type Stage, useAdminQuery } from "../../_components/AdminUi";
import { AttachmentGallery, toAttachments } from "../../_components/Attachments";
import { galleryOf } from "@/lib/gallery";

// same pipeline as /admin/products/approvals: new -> processing -> approved / rejected.
// Only approved services are shown on the public site.
const fetchApprovals = async (): Promise<ServiceApprovalItem[]> => (await api.admin.serviceApprovals.list()) ?? [];

export default function ServiceApprovalsPage() {
  const { t } = useLang();
  const { data: items, loading, error, reload: load } = useAdminQuery(fetchApprovals, [], "โหลดคำขอบริการไม่สำเร็จ");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [filter, setFilter] = useState<string | null>("new");
  const [drawerId, setDrawerId] = useState<number | null>(null);

  // PATCH /admin/approvals/services/:id/stage
  async function move(item: ServiceApprovalItem, next: Stage) {
    let notes: string | undefined;
    if (next === "rejected") {
      const reason = window.prompt(t("เหตุผลที่ปฏิเสธ (ไม่บังคับ)", "Reject reason (optional)"));
      if (reason === null) return;
      notes = reason.trim() || undefined;
    }
    setBusyId(item.approvalId);
    setActionError("");
    try {
      await api.admin.serviceApprovals.updateStage(item.approvalId, stageBody(next, notes));
      if (next === "approved" || next === "rejected") setDrawerId(null);
      await load();
    } catch (err) {
      setActionError(errorMessage(err, "อัปเดตสถานะไม่สำเร็จ"));
    } finally {
      setBusyId(null);
    }
  }

  const advance = (item: ServiceApprovalItem) => {
    const stage = toStage(item.status);
    if (stage === "new") move(item, "processing");
    else if (stage === "processing") move(item, "approved");
  };

  if (loading) return <LoadingState text="กำลังโหลดคำขอบริการ..." />;
  if (error) return <ErrorState text={error} onRetry={load} />;

  const stageOf = (s: ServiceApprovalItem) => toStage(s.status);
  const byStage = (stage: string) => items.filter((s) => stageOf(s) === stage);
  const price = (s: ServiceApprovalItem) => `${Number(s.service.servicePrice).toLocaleString()} ฿ · ${s.service.serviceDuration} ${t("นาที", "min")}`;

  const steps = pipelineSteps(
    [t("คำขอใหม่", "New Requests"), t("กำลังดำเนินการ", "Processing"), t("อนุมัติแล้ว", "Approved")],
    [byStage("new").length, byStage("processing").length, byStage("approved").length],
  );
  const visible = filter ? byStage(filter) : items.filter((s) => stageOf(s) !== "rejected");
  const rejected = byStage("rejected");

  const card = (s: ServiceApprovalItem) => {
    const stage = stageOf(s);
    return (
      <PipelineCard
        key={s.approvalId}
        stage={stage}
        title={s.service.serviceName}
        sub1={s.service.shop?.shopName ?? `Shop #${s.service.shopId}`}
        sub2={price(s)}
        date={formatDate(s.createdAt)}
        busy={busyId === s.approvalId}
        onAdvance={stage !== "approved" ? () => advance(s) : undefined}
        onReject={stage !== "approved" ? () => move(s, "rejected") : undefined}
        onDetail={() => setDrawerId(s.approvalId)}
      />
    );
  };

  const drawer = items.find((s) => s.approvalId === drawerId);
  const drawerStage = drawer ? stageOf(drawer) : null;

  return (
    <div className="space-y-4">
      {actionError && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">{actionError}</div>}
      <PipelineStepNav steps={steps} active={filter} onSelect={setFilter} />
      {filter ? (
        <PipelineGrid stage={filter} count={visible.length}>
          {visible.map(card)}
        </PipelineGrid>
      ) : (
        <PipelineLayout>
          {PIPELINE.map((col) => (
            <PipelineCol key={col.key} col={col} count={byStage(col.key).length}>
              {byStage(col.key).map(card)}
            </PipelineCol>
          ))}
        </PipelineLayout>
      )}
      {rejected.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#EDE4D3] shadow-sm overflow-hidden">
          <div className="px-5 py-3 border-b border-[#EDE4D3]">
            <h3 className="text-xs font-semibold text-red-500">{t("คำขอที่ปฏิเสธ", "Rejected")}</h3>
          </div>
          <div className="divide-y divide-[#F0EBE2]">
            {rejected.map((s) => (
              <button key={s.approvalId} type="button" onClick={() => setDrawerId(s.approvalId)} className="w-full px-5 py-3 flex items-center gap-3 opacity-55 text-left hover:opacity-80">
                <div className="flex-1">
                  <p className="text-xs font-semibold text-[#231008]">{s.service.serviceName}</p>
                  <p className="text-sm text-[#8B6350]">{s.service.shop?.shopName}</p>
                </div>
                <StageBadge stage="rejected" />
              </button>
            ))}
          </div>
        </div>
      )}

      {drawer && drawerStage && (
        <DetailDrawer title={t("ข้อมูลบริการ", "Service Detail")} onClose={() => setDrawerId(null)}>
          <div className="p-5 space-y-4">
            <div>
              <p className="font-bold text-[#231008] text-base leading-snug">{drawer.service.serviceName}</p>
              <StageBadge stage={drawerStage} />
            </div>
            <InfoRows
              rows={[
                [t("ร้านค้า", "Shop"), drawer.service.shop?.shopName ?? `Shop #${drawer.service.shopId}`],
                [
                  t("หมวดหมู่", "Categories"),
                  drawer.service.categories?.map((c) => c.categoryName).join(", ") || drawer.service.category?.categoryName || "—",
                ],
                [t("ราคา / ระยะเวลา", "Price / duration"), price(drawer)],
                [t("ยื่นเมื่อ", "Submitted"), formatDate(drawer.createdAt)],
              ]}
            />
            <div className="bg-[#F7F3EC] rounded-xl p-3 text-xs text-[#5C3D2E] space-y-2">
              <p className="font-semibold text-[#231008] mb-1">{t("รายละเอียด", "Description")}</p>
              <p className="whitespace-pre-line">{drawer.service.serviceDescription || "—"}</p>
            </div>
            <AttachmentGallery
              title={t("รูปบริการ", "Service image")}
              hint={t("ตรวจว่าภาพตรงกับบริการและไม่มีเนื้อหาไม่เหมาะสม", "Check the image matches the service and is appropriate")}
              items={toAttachments(galleryOf(drawer.service.serviceImages, drawer.service.serviceImage), t("รูปบริการ", "Service image"))}
              emptyText={t("ไม่ได้แนบรูปบริการ", "No service image attached")}
            />
            {drawer.adminNotes && (
              <div className="bg-[#F7F3EC] rounded-xl p-3 text-xs text-[#5C3D2E]">
                <p className="font-semibold text-[#231008] mb-1">{t("หมายเหตุ", "Note")}</p>
                {drawer.adminNotes}
              </div>
            )}
            {(drawerStage === "new" || drawerStage === "processing") && (
              <div className="pt-2 border-t border-[#EDE4D3] flex flex-col gap-2">
                <button
                  type="button"
                  disabled={busyId === drawer.approvalId}
                  onClick={() => advance(drawer)}
                  className={`w-full text-sm font-semibold py-2.5 rounded-xl text-white transition-colors disabled:opacity-40 ${
                    drawerStage === "new" ? "bg-[#5A3A22] hover:bg-[#6E4A2E]" : "bg-[#5C9F5E] hover:bg-[#4C8A4E]"
                  }`}
                >
                  {drawerStage === "new" ? t("รับเรื่อง — กำลังดำเนินการ", "Move to Processing") : t("อนุมัติบริการ", "Approve Service")}
                </button>
                <button
                  type="button"
                  disabled={busyId === drawer.approvalId}
                  onClick={() => move(drawer, "rejected")}
                  className="w-full rounded-xl border border-[#E3A79F] bg-white py-2.5 text-sm font-semibold text-[#B5473C] transition-colors hover:border-[#C2564A] hover:bg-[#FDF1EE] hover:text-[#A3423A] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#C2564A] disabled:opacity-40"
                >
                  {t("ปฏิเสธ", "Reject")}
                </button>
              </div>
            )}
          </div>
        </DetailDrawer>
      )}
    </div>
  );
}
