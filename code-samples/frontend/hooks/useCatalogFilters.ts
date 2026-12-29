"use client";

import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  EMPTY_FILTERS,
  filtersToQuery,
  parseFilters,
  type AllowedValues,
  type CatalogFilters,
} from "@/lib/catalogFilters";

// Filter state for the public Services / Products pages. It starts from the address bar and
// writes every change back to it, so a shared link or the browser's back button (after opening
// an item) brings the same view back. Call it below a <Suspense>, like any useSearchParams user.
export function useCatalogFilters(allowed: AllowedValues) {
  const params = useSearchParams();
  const [filters, setFilters] = useState<CatalogFilters>(() => parseFilters(params, allowed));

  useEffect(() => {
    const query = filtersToQuery(filters);
    const next = window.location.pathname + (query ? `?${query}` : "");
    if (next !== window.location.pathname + window.location.search) {
      window.history.replaceState(null, "", next);
    }
  }, [filters]);

  const patch = useCallback(
    (change: Partial<CatalogFilters>) => setFilters((f) => ({ ...f, ...change })),
    [],
  );
  // "Clear filters" also empties the search box but keeps the chosen sort order
  const clear = useCallback(() => setFilters((f) => ({ ...EMPTY_FILTERS, sort: f.sort })), []);

  return { filters, patch, clear };
}
