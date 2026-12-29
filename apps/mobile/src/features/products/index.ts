// Public API of the products feature. Code outside this folder imports
// from "@/features/products" only, never from its internal files.
export { productKeys } from "./api/product-keys";

export { ProductList } from "./components/product-list";
export { ProductDetails } from "./components/product-details";
export { FiltersButton } from "./components/filters-button";
export { FiltersForm } from "./components/filters-form";
