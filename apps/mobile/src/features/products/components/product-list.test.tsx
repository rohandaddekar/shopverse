import type { Product } from "@shopverse/shared-types";
import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";

import { renderWithProviders } from "@/testing/render";
import { server } from "@/testing/server";

import { useProductFiltersStore } from "../store/product-filters-store";
import { ProductList } from "./product-list";

beforeEach(() => useProductFiltersStore.setState({ filters: {} }));

function product(id: string, title: string): Product {
  return {
    id,
    sku: id,
    title,
    slug: id,
    description: "",
    brand: "Acme",
    categoryId: "c1",
    price: 49900,
    mrp: 99800,
    stock: 5,
    images: [],
    attributes: {},
    status: "active",
    rating: { avg: 4.25, count: 12 },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

describe("ProductList", () => {
  it("loads the next products by cursor at the end of the list", async () => {
    const requests: string[] = [];
    server.use(
      http.get("*/api/products", ({ request }) => {
        const url = new URL(request.url);
        requests.push(url.search);

        // Like the real service: only the first answer has a total.
        return url.searchParams.has("cursor")
          ? HttpResponse.json({
              data: [product("p2", "Second")],
              meta: { limit: 20, nextCursor: null },
            })
          : HttpResponse.json({
              data: [product("p1", "First")],
              meta: { page: 1, limit: 20, total: 2, nextCursor: "cursor-1" },
            });
      }),
    );
    await renderWithProviders(<ProductList />);

    // The test has no real screen to scroll, so call onEndReached directly.
    await fireEvent(await screen.findByText("First"), "endReached");

    expect(await screen.findByText("Second")).toBeOnTheScreen();
    expect(screen.getByText("First")).toBeOnTheScreen();
    // The total comes from the first answer.
    expect(screen.getByText("You've seen all 2 products")).toBeOnTheScreen();

    await fireEvent(screen.getByText("First"), "endReached"); // nothing left
    expect(requests).toEqual(["?limit=20", "?limit=20&cursor=cursor-1"]);
  });

  it("starts at the top with the new filters when they change", async () => {
    const requests: string[] = [];
    server.use(
      http.get("*/api/products", ({ request }) => {
        requests.push(new URL(request.url).search);
        return HttpResponse.json({
          data: [],
          meta: { page: 1, limit: 20, total: 0, nextCursor: null },
        });
      }),
    );
    await renderWithProviders(<ProductList />);
    expect(await screen.findByText("No products found")).toBeOnTheScreen();

    await act(() =>
      useProductFiltersStore.getState().setFilters({ minPrice: 50000 }),
    );

    await waitFor(() =>
      expect(requests).toEqual(["?limit=20", "?limit=20&minPrice=50000"]),
    );

    // Wait for the second answer too, so nothing updates after the test.
    expect(await screen.findByText("No products found")).toBeOnTheScreen();
  });
});
