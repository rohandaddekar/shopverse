import type { Product } from "@shopverse/shared-types";
import { act, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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

// Answers GET /products like the real service. Each inner array is one part:
// no cursor = the first part (with a total), then "cursor-1", "cursor-2", ...
// Returns the query strings it got, so a test can check them.
function productsBackend(parts: Product[][]) {
  const requests: URLSearchParams[] = [];

  server.use(
    http.get("*/api/products", ({ request }) => {
      const params = new URL(request.url).searchParams;
      requests.push(params);

      const index = Number(params.get("cursor")?.replace("cursor-", "") ?? 0);
      const meta = {
        limit: Number(params.get("limit")),
        nextCursor: index + 1 < parts.length ? `cursor-${index + 1}` : null,
      };
      return HttpResponse.json({
        data: parts[index],
        meta:
          index === 0 ? { ...meta, page: 1, total: parts.flat().length } : meta,
      });
    }),
  );
  return requests;
}

// jsdom has no layout, so nothing is ever "on the screen" and it has no
// IntersectionObserver. This fake lets a test say "the user scrolled down".
const observers = new Set<() => void>();

class FakeIntersectionObserver {
  private notify: () => void;

  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.notify = () => callback([{ isIntersecting: true }]);
  }
  observe() {
    observers.add(this.notify);
  }
  disconnect() {
    observers.delete(this.notify);
  }
}

function scrollToEnd() {
  act(() => observers.forEach((notify) => notify()));
}

beforeEach(() => {
  observers.clear();
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});
afterEach(() => vi.unstubAllGlobals());

describe("ProductList", () => {
  it("shows placeholders while loading", () => {
    server.use(
      http.get("*/api/products", async () => {
        await delay("infinite");
      }),
    );
    renderWithProviders(<ProductList />);

    // Skeletons have no text or role, so find them by shadcn's data-slot.
    expect(
      document.querySelectorAll('[data-slot="skeleton"]').length,
    ).toBeGreaterThan(0);
  });

  it("shows each product with price, discount and a link to its page", async () => {
    productsBackend([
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
    ]);
    renderWithProviders(<ProductList />);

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

  it("loads the next products at the end of the list, until there are no more", async () => {
    const requests = productsBackend([
      [product({ id: "p1", title: "First" })],
      [product({ id: "p2", title: "Second" })],
      [product({ id: "p3", title: "Third" })],
    ]);
    renderWithProviders(<ProductList filters={{ minPrice: 50000 }} />);

    await screen.findByText("First");
    expect(screen.getByText("3 products")).toBeInTheDocument();
    expect(screen.queryByText("Second")).not.toBeInTheDocument();

    scrollToEnd();
    await screen.findByText("Second");
    scrollToEnd();
    await screen.findByText("Third");

    // Everything loaded so far stays, and the total is still known.
    expect(screen.getByText("First")).toBeInTheDocument();
    expect(screen.getByText("3 products")).toBeInTheDocument();
    expect(screen.getByText(/reached the end/)).toBeInTheDocument();

    scrollToEnd(); // nothing left: no 4th request
    expect(requests.map((params) => params.get("cursor"))).toEqual([
      null,
      "cursor-1",
      "cursor-2",
    ]);
    // The filters go with every request.
    expect(requests.every((p) => p.get("minPrice") === "50000")).toBe(true);
  });

  it("keeps the products when loading more fails, and Try again continues", async () => {
    productsBackend([
      [product({ id: "p1", title: "First" })],
      [product({ id: "p2", title: "Second" })],
    ]);
    const { user } = renderWithProviders(<ProductList />);
    await screen.findByText("First");

    server.use(
      http.get("*/api/products", () =>
        errorResponse(503, "SERVICE_UNAVAILABLE"),
      ),
    );
    scrollToEnd();
    const tryAgain = await screen.findByRole("button", { name: "Try again" });

    expect(screen.getByText("First")).toBeInTheDocument();
    // Nothing watches the scroll now, or it would retry over and over.
    expect(observers.size).toBe(0);

    productsBackend([
      [product({ id: "p1", title: "First" })],
      [product({ id: "p2", title: "Second" })],
    ]);
    await user.click(tryAgain);

    expect(await screen.findByText("Second")).toBeInTheDocument();
    await waitFor(() => expect(tryAgain).not.toBeInTheDocument());
  });

  // The page with two filters to switch between.
  function Switch({ from, to }: { from: number; to: number }) {
    const [minPrice, setMinPrice] = useState(from);
    return (
      <>
        <button onClick={() => setMinPrice(to)}>Change filter</button>
        <ProductList filters={{ minPrice }} />
      </>
    );
  }

  it.each([
    ["products", [product({ title: "Old" })], "1 products"],
    ["no products", [], "No products match these filters."],
  ])(
    "shows that new filters are loading (before: %s)",
    async (_name, before, oldText) => {
      productsBackend([before]);
      const { user } = renderWithProviders(<Switch from={1} to={2} />);
      await screen.findByText(oldText);

      server.use(
        http.get("*/api/products", async () => {
          await delay("infinite");
        }),
      );
      await user.click(screen.getByRole("button", { name: "Change filter" }));

      expect(await screen.findByRole("status")).toHaveTextContent(
        "Loading products...",
      );
      // The old answer isn't true for the new filters.
      expect(screen.queryByText(oldText)).not.toBeInTheDocument();
    },
  );

  it("says so when no product matches the filters", async () => {
    productsBackend([[]]);
    renderWithProviders(<ProductList filters={{ minPrice: 50000 }} />);

    expect(
      await screen.findByText("No products match these filters."),
    ).toBeInTheDocument();
  });

  it("shows an error, and Try again loads the products", async () => {
    server.use(
      http.get("*/api/products", () =>
        errorResponse(503, "SERVICE_UNAVAILABLE"),
      ),
    );
    const { user } = renderWithProviders(<ProductList />);
    const tryAgain = await screen.findByRole("button", { name: "Try again" });

    productsBackend([[product({})]]); // the service is back
    await user.click(tryAgain);

    expect(await screen.findByText("Running Shoes")).toBeInTheDocument();
  });
});
