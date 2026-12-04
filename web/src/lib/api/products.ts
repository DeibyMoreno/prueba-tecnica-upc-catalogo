import type { ApiClient, Product } from "@/lib/api/types";

export function getProducts(api: ApiClient): Promise<Product[]> {
  return api.request<Product[]>("/products", { method: "GET" });
}

export function getProduct(api: ApiClient, id: number): Promise<Product> {
  return api.request<Product>(`/products/${id}`, { method: "GET" });
}
