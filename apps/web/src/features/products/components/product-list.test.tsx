import type { Product } from "@shopverse/shared-types";
import { screen, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { ProductList } from "./product-list";

function product(overrides: Partial<Product>): Product {
  return {
    id: "p1",
    sku: "SKU-1",
    title: "Running Shoes",
    slug: "running-shoes",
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
    ...overrides,
  };
}

// Answers GET /products like the real service (page and limit from the URL).
function productsBackend(data: Product[], total: number) {
  server.use(
    http.get("*/api/products", ({ request }) => {
      const params = new URL(request.url).searchParams;
      return HttpResponse.json({
        data,
        meta: {
          page: Number(params.get("page")),
          limit: Number(params.get("limit")),
          total,
        },
      });
    }),
  );
}

describe("ProductList", () => {
  it("shows placeholders while loading", () => {
    server.use(
      http.get("*/api/products", async () => {
        await delay("infinite");
      }),
    );
    renderWithProviders(<ProductList page={1} />);

    // Skeletons have no text or role, so find them by shadcn's data-slot.
    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
  });

  it("shows each product with price, discount and a link to its page", async () => {
    productsBackend(
      [
        product({}),
        product({
          id: "p2",
          title: "Plain Mug",
          price: 20000,
          mrp: 20000,
          stock: 0,
          rating: { avg: 0, count: 0 },
        }),
      ],
      2,
    );
    renderWithProviders(<ProductList page={1} />);

    const shoes = await screen.findByRole("link", { name: /Running Shoes/ });
    expect(shoes).toHaveAttribute("href", "/products/p1");
    expect(shoes).toHaveTextContent("₹499.00"); // 49900 paise
    expect(shoes).toHaveTextContent("50% off");
    expect(within(shoes).queryByText("Out of stock")).not.toBeInTheDocument();

    const mug = screen.getByRole("link", { name: /Plain Mug/ });
    expect(mug).toHaveTextContent("Out of stock");
    expect(mug).toHaveTextContent("No reviews yet");
    expect(mug).not.toHaveTextContent("% off"); // price = mrp
  });

  it("links to the next and previous page", async () => {
    productsBackend([product({})], 60); // 24 per page → 3 pages
    renderWithProviders(<ProductList page={2} />);

    expect(await screen.findByText("Page 2 of 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute(
      "href",
      "/?page=1",
    );
    expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/?page=3",
    );
  });

  it("keeps the filters in the page links", async () => {
    productsBackend([product({})], 60);
    renderWithProviders(<ProductList page={2} filters={{ minPrice: 50000 }} />);

    expect(await screen.findByRole("link", { name: "Next" })).toHaveAttribute(
      "href",
      "/?page=3&minPrice=50000",
    );
  });

  it("says so when no product matches the filters", async () => {
    productsBackend([], 0);
    renderWithProviders(<ProductList page={1} filters={{ minPrice: 50000 }} />);

    expect(
      await screen.findByText("No products match these filters."),
    ).toBeInTheDocument();
  });

  it("has no previous or next page when everything fits on one", async () => {
    productsBackend([product({})], 1);
    renderWithProviders(<ProductList page={1} />);

    expect(
      await screen.findByRole("button", { name: "Previous" }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("offers a way back when the page number is too high", async () => {
    productsBackend([], 60);
    renderWithProviders(<ProductList page={99999} />);

    expect(
      await screen.findByText("No products on this page."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Back to page 1" }),
    ).toHaveAttribute("href", "/");
  });

  it("shows an error, and Try again loads the products", async () => {
    server.use(
      http.get("*/api/products", () =>
        errorResponse(503, "SERVICE_UNAVAILABLE"),
      ),
    );
    const { user } = renderWithProviders(<ProductList page={1} />);
    const tryAgain = await screen.findByRole("button", { name: "Try again" });

    productsBackend([product({})], 1); // the service is back
    await user.click(tryAgain);

    expect(await screen.findByText("Running Shoes")).toBeInTheDocument();
  });
});
