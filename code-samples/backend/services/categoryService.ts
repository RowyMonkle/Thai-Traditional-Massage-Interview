import { and, eq, inArray } from "drizzle-orm";
import { db } from "../db";
import {
  categories,
  productCategories,
  serviceCategories,
} from "../schema";

// Products and services each have 1-3 categories of their own type.
export const MAX_ITEM_CATEGORIES = 3;

type Kind = "product" | "service";
type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];
export type ItemCategory = { categoryId: number; categoryName: string };

/*
Reads the categories from a request body: `categories` (array, preferred) or the older single
`category`. Returns the ids in the chosen order, or an error message for a 400.
`required: false` (updates) returns null when neither field was sent.
*/
export async function parseCategoryIds(
  body: Record<string, unknown>,
  kind: Kind,
  { required }: { required: boolean },
): Promise<{ ids: number[] } | { error: string } | null> {
  const raw =
    body.categories !== undefined
      ? body.categories
      : body.category !== undefined && body.category !== null && body.category !== ""
        ? [body.category]
        : undefined;
  if (raw === undefined) {
    return required
      ? { error: "Please choose 1-3 categories, กรุณาเลือกหมวดหมู่ 1-3 หมวด" }
      : null;
  }
  if (!Array.isArray(raw)) {
    return { error: "categories must be an array of category ids" };
  }
  const ids = [...new Set(raw.map(Number))];
  if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
    return { error: "categories must be an array of category ids" };
  }
  if (ids.length < 1 || ids.length > MAX_ITEM_CATEGORIES) {
    return {
      error: `Choose 1-${MAX_ITEM_CATEGORIES} categories, เลือกหมวดหมู่ได้ 1-${MAX_ITEM_CATEGORIES} หมวด`,
    };
  }
  const found = await db
    .select({ categoryId: categories.categoryId, categoryType: categories.categoryType })
    .from(categories)
    .where(inArray(categories.categoryId, ids));
  if (found.length !== ids.length) {
    return { error: "Category not found, ไม่พบหมวดหมู่ที่เลือก" };
  }
  if (found.some((c) => c.categoryType !== kind)) {
    return {
      error:
        kind === "service"
          ? "Only service categories can be used for a service, บริการต้องใช้หมวดหมู่ของบริการเท่านั้น"
          : "Only product categories can be used for a product, สินค้าต้องใช้หมวดหมู่ของสินค้าเท่านั้น",
    };
  }
  return { ids };
}

// Replace the item's categories (call inside the same transaction as the item insert/update)
export async function setItemCategories(
  exec: Executor,
  kind: Kind,
  itemId: number,
  ids: number[],
) {
  if (kind === "product") {
    await exec.delete(productCategories).where(eq(productCategories.productId, itemId));
    await exec
      .insert(productCategories)
      .values(ids.map((categoryId) => ({ productId: itemId, categoryId })));
  } else {
    await exec.delete(serviceCategories).where(eq(serviceCategories.serviceId, itemId));
    await exec
      .insert(serviceCategories)
      .values(ids.map((categoryId) => ({ serviceId: itemId, categoryId })));
  }
}

// itemId -> its categories (primary first). Items without link rows fall back to their primary.
async function categoriesByItem(kind: Kind, ids: number[]) {
  const map = new Map<number, ItemCategory[]>();
  if (ids.length === 0) return map;
  const rows =
    kind === "product"
      ? await db
          .select({
            itemId: productCategories.productId,
            categoryId: categories.categoryId,
            categoryName: categories.categoryName,
          })
          .from(productCategories)
          .innerJoin(categories, eq(categories.categoryId, productCategories.categoryId))
          .where(
            and(
              inArray(productCategories.productId, ids),
              eq(categories.categoryType, "product"),
            ),
          )
      : await db
          .select({
            itemId: serviceCategories.serviceId,
            categoryId: categories.categoryId,
            categoryName: categories.categoryName,
          })
          .from(serviceCategories)
          .innerJoin(categories, eq(categories.categoryId, serviceCategories.categoryId))
          .where(
            and(
              inArray(serviceCategories.serviceId, ids),
              eq(categories.categoryType, "service"),
            ),
          );
  for (const r of rows) {
    const list = map.get(r.itemId) ?? [];
    list.push({ categoryId: r.categoryId, categoryName: r.categoryName });
    map.set(r.itemId, list);
  }
  return map;
}

/*
Adds `categories: [{ categoryId, categoryName }]` to each row, primary category (row.categoryId) first.
Rows without link rows (e.g. inserted by a seed script) fall back to their primary category,
but only when it really is a category of this kind.
*/
export async function withCategories<T extends Record<string, any>>(
  kind: Kind,
  rows: T[],
  idOf: (row: T) => number,
): Promise<(T & { categories: ItemCategory[] })[]> {
  const map = await categoriesByItem(kind, rows.map(idOf));
  const missing = [
    ...new Set(
      rows
        .filter((r) => !map.has(idOf(r)) && Number(r.categoryId) > 0)
        .map((r) => Number(r.categoryId)),
    ),
  ];
  const primaries = new Map<number, ItemCategory>();
  if (missing.length > 0) {
    const found = await db
      .select({ categoryId: categories.categoryId, categoryName: categories.categoryName })
      .from(categories)
      .where(and(inArray(categories.categoryId, missing), eq(categories.categoryType, kind)));
    for (const c of found) primaries.set(c.categoryId, c);
  }
  return rows.map((row) => {
    const primaryId = Number(row.categoryId ?? 0);
    const list = map.get(idOf(row));
    const fallback = primaries.get(primaryId);
    const sorted = list
      ? [...list].sort(
          (a, b) => Number(b.categoryId === primaryId) - Number(a.categoryId === primaryId),
        )
      : fallback
        ? [fallback]
        : [];
    return { ...row, categories: sorted };
  });
}
