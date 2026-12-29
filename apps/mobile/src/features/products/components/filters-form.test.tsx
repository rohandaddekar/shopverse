import type { Category } from "@shopverse/shared-types";
import { screen } from "@testing-library/react-native";
import { http, HttpResponse } from "msw";

import { renderWithProviders } from "@/testing/render";
import { errorResponse, server } from "@/testing/server";

import { useProductFiltersStore } from "../store/product-filters-store";
import { FiltersForm } from "./filters-form";

const WOMEN_SHOES = "a".repeat(24);

const categories: Category[] = [
  { id: "top", name: "Clothing", parentId: null },
  { id: "women", name: "Women", parentId: "top" },
  { id: WOMEN_SHOES, name: "Shoes", parentId: "women" },
];

const filters = () => useProductFiltersStore.getState().filters;
const min = () => screen.getByLabelText("Min price (₹)");
const max = () => screen.getByLabelText("Max price (₹)");
const show = () => screen.getByRole("button", { name: "Show products" });

beforeEach(() => {
  // The store lives outside React, so it survives from test to test.
  useProductFiltersStore.setState({ filters: {} });
  server.use(
    http.get("*/api/categories", () => HttpResponse.json({ data: categories })),
  );
});

async function openForm() {
  const onDone = jest.fn();
  const { user } = await renderWithProviders(<FiltersForm onDone={onDone} />);
  return { user, onDone };
}

describe("FiltersForm", () => {
  it("saves the category, and the prices in paise, only on Show products", async () => {
    const { user, onDone } = await openForm();

    await user.press(
      await screen.findByRole("radio", { name: "Women › Shoes" }),
    );
    await user.type(min(), "500");
    await user.type(max(), "999.99");
    expect(screen.getByRole("radio", { name: "Women › Shoes" })).toBeChecked();
    expect(filters()).toEqual({});

    await user.press(show());

    expect(filters()).toEqual({
      categoryId: WOMEN_SHOES,
      minPrice: 50000,
      maxPrice: 99999,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("rejects min > max and changes nothing", async () => {
    const { user, onDone } = await openForm();

    await user.type(min(), "900");
    await user.type(max(), "100");
    await user.press(show());

    expect(
      await screen.findByText("Min cannot be more than max"),
    ).toBeOnTheScreen();
    expect(filters()).toEqual({});
    expect(onDone).not.toHaveBeenCalled();
  });

  it("opens with the current filters, and Clear removes them", async () => {
    useProductFiltersStore.setState({
      filters: { categoryId: WOMEN_SHOES, minPrice: 50000 },
    });
    const { user, onDone } = await openForm();

    expect(
      await screen.findByRole("radio", { name: "Women › Shoes" }),
    ).toBeChecked();
    expect(min()).toHaveDisplayValue("500");

    await user.press(screen.getByRole("button", { name: "Clear" }));

    expect(filters()).toEqual({});
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("still filters by price when the categories can't be loaded", async () => {
    server.use(
      http.get("*/api/categories", () => errorResponse(500, "INTERNAL_ERROR")),
    );
    const { user } = await openForm();
    expect(
      await screen.findByText("Couldn't load categories."),
    ).toBeOnTheScreen();

    await user.type(min(), "500");
    await user.press(show());

    expect(filters()).toEqual({ minPrice: 50000 });
  });
});
