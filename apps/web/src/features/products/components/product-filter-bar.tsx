import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useSearchParams } from "react-router";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { useCategories } from "../api/get-categories";
import { useInfiniteProducts } from "../api/get-products";
import { groupCategories } from "../utils/category-groups";
import { type ProductFilters, toProductSearch } from "../utils/product-filters";

// People type rupees, the URL and the API use paise. "" = no limit.
const rupees = z
  .string()
  .trim()
  .regex(/^(\d{1,8}(\.\d{1,2})?)?$/, "Enter a price like 499");

const PriceFormSchema = z
  .object({ min: rupees, max: rupees })
  .refine((v) => !v.min || !v.max || Number(v.min) <= Number(v.max), {
    message: "Min cannot be more than max",
    path: ["min"],
  });

const toPaise = (value: string) =>
  value === "" ? undefined : Math.round(Number(value) * 100);

const toRupees = (paise?: number) =>
  paise === undefined ? "" : String(paise / 100);

export function ProductFilterBar({ filters }: { filters: ProductFilters }) {
  const [, setSearchParams] = useSearchParams();
  const categories = useCategories();
  // The same query as in ProductList: one cache entry, one request. Here we
  // only want to know whether products for new filters are still loading.
  const { isPlaceholderData: isApplying } = useInfiniteProducts(filters);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(PriceFormSchema),
    // `values` (not defaultValues): the inputs follow the URL, e.g. on Back.
    values: {
      min: toRupees(filters.minPrice),
      max: toRupees(filters.maxPrice),
    },
  });

  // Only changes the URL. The page reads the URL and the list refetches.
  // New filters = a new list, starting at the top.
  const applyFilters = (changes: ProductFilters) => {
    setSearchParams(toProductSearch({ ...filters, ...changes }));
  };

  const priceError = errors.min?.message ?? errors.max?.message;
  const hasFilters = toProductSearch(filters) !== "";

  return (
    // Sticky: stays at the top while the list scrolls under it. The negative
    // margin + padding make its background as wide as the page content. Not on
    // small screens: there the bar is so tall that it would cover the products.
    <div className="flex flex-col gap-2 md:sticky md:top-0 md:z-10 md:-mx-4 md:border-b md:bg-background md:px-4 md:py-3">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="category">Category</Label>
          <select
            id="category"
            className="h-8 w-64 rounded-lg border border-input bg-background px-2.5 text-sm"
            value={filters.categoryId ?? ""}
            onChange={(e) =>
              applyFilters({ categoryId: e.target.value || undefined })
            }
          >
            <option value="">
              {categories.isPending
                ? "Loading categories..."
                : categories.isError
                  ? "Couldn't load categories"
                  : "All categories"}
            </option>
            {groupCategories(categories.data ?? []).map((group) => (
              <optgroup key={group.id} label={group.name}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <form
          noValidate
          className="flex items-end gap-2"
          onSubmit={handleSubmit(({ min, max }) =>
            applyFilters({ minPrice: toPaise(min), maxPrice: toPaise(max) }),
          )}
        >
          <div className="flex w-28 flex-col gap-2">
            <Label htmlFor="min-price">Min price (₹)</Label>
            <Input
              id="min-price"
              inputMode="decimal"
              aria-invalid={errors.min ? true : undefined}
              aria-describedby={priceError ? "price-error" : undefined}
              {...register("min")}
            />
          </div>
          <div className="flex w-28 flex-col gap-2">
            <Label htmlFor="max-price">Max price (₹)</Label>
            <Input
              id="max-price"
              inputMode="decimal"
              aria-invalid={errors.max ? true : undefined}
              aria-describedby={priceError ? "price-error" : undefined}
              {...register("max")}
            />
          </div>
          <Button type="submit" variant="outline" loading={isApplying}>
            Apply
          </Button>
        </form>

        {hasFilters && (
          <Button variant="ghost" onClick={() => setSearchParams("")}>
            Clear filters
          </Button>
        )}
      </div>

      {priceError && (
        <p id="price-error" role="alert" className="text-sm text-destructive">
          {priceError}
        </p>
      )}
    </div>
  );
}
