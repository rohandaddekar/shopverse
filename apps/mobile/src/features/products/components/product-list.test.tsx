import { act, screen, waitFor } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";

import { renderWithProviders } from "@/testing/render";
import { server } from "@/testing/server";

import { useProductFiltersStore } from "../store/product-filters-store";
import { ProductList } from "./product-list";

beforeEach(() => useProductFiltersStore.setState({ filters: {} }));

describe("ProductList", () => {
  it("asks for page 1 with the new filters when they change", async () => {
    const requests: string[] = [];
    server.use(
      http.get("*/api/products", ({ request }) => {
        requests.push(new URL(request.url).search);
        return HttpResponse.json({
          data: [],
          meta: { page: 1, limit: 20, total: 0 },
        });
      }),
    );
    await renderWithProviders(<ProductList />);
    expect(await screen.findByText("No products found")).toBeOnTheScreen();

    await act(() =>
      useProductFiltersStore.getState().setFilters({ minPrice: 50000 }),
    );

    await waitFor(() =>
      expect(requests).toEqual([
        "?page=1&limit=20",
        "?page=1&limit=20&minPrice=50000",
      ]),
    );

    // Wait for the second answer too, so nothing updates after the test.
    expect(await screen.findByText("No products found")).toBeOnTheScreen();
  });
});
