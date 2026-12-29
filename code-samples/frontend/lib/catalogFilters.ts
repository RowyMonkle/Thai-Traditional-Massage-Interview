// Search + filter model shared by the public Massage Services and Products pages.
// Pure helpers only (no React); the state hook is hooks/useCatalogFilters.ts and the UI is
// app/components/CatalogFilters.

import { localName, term, termEn } from "./i18nTerms";

export type CatalogFilters = {
  q: string; // free-text search
  price: string; // price bucket id, "" = any
  category: string; // category name as stored (Thai), "" = any
  area: string; // area as stored (Thai), "" = any
  duration: string; // duration bucket id, "" = any (services only)
  openNow: boolean; // services only
  certified: boolean; // shops certified by the association
  sort: string; // "" = the order the API sent
};

export const EMPTY_FILTERS: CatalogFilters = {
  q: "",
  price: "",
  category: "",
  area: "",
  duration: "",
  openNow: false,
  certified: false,
  sort: "",
};

// A bucket is a labelled price / duration band. `test` decides membership, so every page can
// pick its own edges. Upper edges are inclusive: a ฿500 item is in "฿300–500", not "฿500–1,000",
// the same rule the Find Shops price filter uses.
export type Bucket = {
  id: string;
  th: string;
  en: string;
  test: (n: number) => boolean;
};

// "Nearest first" needs the visitor's position, which is asked only after they pick it,
// so it is never written to (or read from) the address bar.
const SORT_NOT_SHAREABLE = "nearest";

export type AllowedValues = { price?: string[]; duration?: string[]; sort?: string[] };

// address bar -> filters. Unknown bucket ids and sorts are dropped so an old link cannot leave
// the page filtering on something the controls no longer show.
export function parseFilters(
  params: { get(name: string): string | null },
  allowed: AllowedValues,
): CatalogFilters {
  const pick = (value: string | null, list?: string[]) =>
    value && list?.includes(value) && value !== SORT_NOT_SHAREABLE ? value : "";
  return {
    q: (params.get("q") ?? "").slice(0, 100),
    price: pick(params.get("price"), allowed.price),
    category: params.get("type") ?? "",
    area: params.get("area") ?? "",
    duration: pick(params.get("time"), allowed.duration),
    openNow: params.get("open") === "1",
    certified: params.get("cert") === "1",
    sort: pick(params.get("sort"), allowed.sort),
  };
}

// filters -> query string without the "?" ("" when nothing is set)
export function filtersToQuery(f: CatalogFilters): string {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set("q", f.q);
  if (f.price) p.set("price", f.price);
  if (f.category) p.set("type", f.category);
  if (f.area) p.set("area", f.area);
  if (f.duration) p.set("time", f.duration);
  if (f.openNow) p.set("open", "1");
  if (f.certified) p.set("cert", "1");
  if (f.sort && f.sort !== SORT_NOT_SHAREABLE) p.set("sort", f.sort);
  return p.toString();
}

// how many of the filter controls (not the search box, not the sort) are narrowing the list
export function activeFilterCount(f: CatalogFilters): number {
  return [f.price, f.category, f.area, f.duration, f.openNow, f.certified].filter(Boolean).length;
}

export const foldText = (s: string) => s.normalize("NFKC").toLowerCase();

// Every word typed must appear somewhere in the item's text (any order). Thai has no spaces, so
// a Thai phrase is matched as one piece. `fields` should hold both languages (see withEnglish).
export function matchesQuery(query: string, fields: (string | null | undefined)[]): boolean {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = foldText(fields.filter(Boolean).join(" "));
  return words.every((w) => haystack.includes(w));
}

// the stored Thai value plus its English display name, so "nimman" finds นิมมาน and vice versa
export function withEnglish(thai: string): string[] {
  const en = termEn(thai);
  return en === thai ? [thai] : [thai, en];
}

// the area shown for a shop: its zone (e.g. นิมมาน), else its district; same rule as Find Shops
export function areaOf(
  location?: { locationZone?: string | null; district?: string | null } | null,
): string {
  return (location?.locationZone || location?.district || "").trim();
}

// how many of `values` fall in each bucket (a bucket with none is still in the map, as 0)
export function bucketCounts(values: number[], buckets: Bucket[]): Map<string, number> {
  return new Map(buckets.map((b) => [b.id, values.filter(b.test).length]));
}

export function tally(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return counts;
}

// values most used first (ties alphabetical), so the order of chips and options stays put
// while the other filters change
export function rankByUse(values: string[]): string[] {
  return [...tally(values).entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "th"))
    .map(([v]) => v);
}

// One line in the search box's suggestion list. Picking it applies a filter (category, area) or
// puts a name into the search box (shop, item).
export type Suggestion = {
  id: string;
  group: "category" | "area" | "shop" | "item";
  label: string; // shown, in the current language
  alt?: string[]; // other spellings the typed text can match (Thai / English)
  onPick: () => void;
};

type SuggestSource = { name: string; shop: string; categories: string[]; area: string };

// Everything the search box can suggest, built from the loaded items (nothing is made up):
// `all` is searched while typing, `quick` is shown before typing, `hints` are the example words
// that roll through the empty search box.
export function buildSuggestions(
  items: SuggestSource[],
  lang: "th" | "en",
  pick: { category: (c: string) => void; area: (a: string) => void; text: (q: string) => void },
  // what to offer before anything is typed; leave "category" out when the page already shows
  // the categories as chips under the search bar
  quickGroups: Suggestion["group"][] = ["area", "shop"],
) {
  const categories = rankByUse(items.flatMap((i) => i.categories));
  const areas = rankByUse(items.map((i) => i.area).filter(Boolean));
  const shops = rankByUse(items.map((i) => i.shop).filter(Boolean));
  const names = rankByUse(items.map((i) => i.name).filter(Boolean));

  const all: Suggestion[] = [
    ...categories.map((c) => ({
      id: `category:${c}`,
      group: "category" as const,
      label: term(c, lang),
      alt: withEnglish(c),
      onPick: () => pick.category(c),
    })),
    ...areas.map((a) => ({
      id: `area:${a}`,
      group: "area" as const,
      label: term(a, lang),
      alt: withEnglish(a),
      onPick: () => pick.area(a),
    })),
    ...shops.map((s) => ({
      id: `shop:${s}`,
      group: "shop" as const,
      label: localName(s, lang),
      alt: [s],
      onPick: () => pick.text(localName(s, lang)),
    })),
    ...names.map((n) => ({
      id: `item:${n}`,
      group: "item" as const,
      label: localName(n, lang),
      alt: [n],
      onPick: () => pick.text(localName(n, lang)),
    })),
  ];

  const ofGroup = (g: Suggestion["group"], n: number) => all.filter((s) => s.group === g).slice(0, n);
  const quick = quickGroups.flatMap((g) => ofGroup(g, g === "shop" ? 3 : 5));
  const hints = [
    ...new Set(
      [ofGroup("category", 1)[0], ofGroup("area", 1)[0], ofGroup("item", 1)[0], ofGroup("shop", 1)[0]]
        .filter((s): s is Suggestion => !!s)
        .map((s) => s.label),
    ),
  ];
  return { all, quick, hints };
}
