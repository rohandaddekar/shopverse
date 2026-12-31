import type { Category } from "@shopverse/shared-types";
import { screen, waitFor } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { useLocation, useSearchParams } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";

import { renderWithProviders } from "@/testing/render";
import { server } from "@/testing/server";

import { parseProductFilters } from "../utils/product-filters";
import { ProductFilterBar } from "./product-filter-bar";

const WOMEN_SHOES = "a".repeat(24);

const categories: Category[] = [
  { id: "top", name: "Clothing", parentId: null },
  { id: "women", name: "Women", parentId: "top" },
  { id: WOMEN_SHOES, name: "Shoes", parentId: "women" },
];

const noProducts = {
  data: [],
  meta: { page: 1, limit: 24, total: 0, nextCursor: null },
};

beforeEach(() => {
  server.use(
    http.get("*/api/categories", () => HttpResponse.json({ data: categories })),
    http.get("*/api/products", () => HttpResponse.json(noProducts)),
  );
});

// Like the real page: reads the filters from the URL. Also shows the URL.
function Page() {
  const [params] = useSearchParams();
  return (
    <>
      <ProductFilterBar filters={parseProductFilters(params)} />
      <output>{useLocation().search}</output>
    </>
  );
}

const url = () => screen.getByRole("status").textContent;

describe("ProductFilterBar", () => {
  it("puts the chosen category in the URL and keeps the price", async () => {
    const { user } = renderWithProviders(<Page />, {
      url: "/?minPrice=50000",
    });
    await screen.findByRole("option", { name: "Women › Shoes" });

    await user.selectOptions(
      screen.getByLabelText("Category"),
      "Women › Shoes",
    );

    expect(url()).toBe(`?categoryId=${WOMEN_SHOES}&minPrice=50000`);
  });

  it("shows the category from the URL once the categories are loaded", async () => {
    renderWithProviders(<Page />, { url: `/?categoryId=${WOMEN_SHOES}` });

    await screen.findByRole("option", { name: "Women › Shoes" });

    expect(screen.getByLabelText("Category")).toHaveValue(WOMEN_SHOES);
  });

  it("turns rupees into paise", async () => {
    const { user } = renderWithProviders(<Page />);

    await user.type(screen.getByLabelText("Min price (₹)"), "500");
    await user.type(screen.getByLabelText("Max price (₹)"), "999.99");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    // The form checks its values first, so the URL changes a moment later.
    await waitFor(() => expect(url()).toBe("?minPrice=50000&maxPrice=99999"));
  });

  it("shows that Apply is working until the products are here", async () => {
    let respond = () => {};
    const productsReady = new Promise<void>((resolve) => (respond = resolve));
    const { user } = renderWithProviders(<Page />);
    const apply = screen.getByRole("button", { name: "Apply" });
    await screen.findByRole("option", { name: "Women › Shoes" });

    server.use(
      http.get("*/api/products", async () => {
        await productsReady;
        return HttpResponse.json(noProducts);
      }),
    );
    await user.type(screen.getByLabelText("Max price (₹)"), "500");
    await user.click(apply);

    await waitFor(() => expect(apply).toBeDisabled());
    expect(apply).toHaveAttribute("aria-busy", "true");

    respond();
    await waitFor(() => expect(apply).toBeEnabled());
  });

  it("says that the categories are loading", async () => {
    server.use(
      http.get("*/api/categories", async () => {
        await delay("infinite");
      }),
    );
    renderWithProviders(<Page />);

    expect(
      await screen.findByRole("option", { name: "Loading categories..." }),
    ).toBeInTheDocument();
  });

  it("rejects min > max and leaves the URL alone", async () => {
    const { user } = renderWithProviders(<Page />);

    await user.type(screen.getByLabelText("Min price (₹)"), "900");
    await user.type(screen.getByLabelText("Max price (₹)"), "100");
    await user.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Min cannot be more than max",
    );
    expect(url()).toBe("");
  });

  it("clears every filter, including the text in the inputs", async () => {
    const { user } = renderWithProviders(<Page />, { url: "/?minPrice=50000" });
    expect(screen.getByLabelText("Min price (₹)")).toHaveValue("500");

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(url()).toBe("");
    expect(screen.getByLabelText("Min price (₹)")).toHaveValue("");
  });
});
