import type { ProductListQuery } from "@shopverse/shared-types";
import { create } from "zustand";

export type ProductFilters = Omit<
  ProductListQuery,
  "page" | "limit" | "cursor"
>;

type ProductFiltersState = {
  filters: ProductFilters;
  setFilters: (filters: ProductFilters) => void;
};

// Web keeps the filters in the URL. A phone has no address bar, and two
// screens need them (Home shows the list, /filters changes them), so they
// live in a store. Not saved on the phone: a restarted app shows everything.
export const useProductFiltersStore = create<ProductFiltersState>()((set) => ({
  filters: {},
  setFilters: (filters) => set({ filters }),
}));
