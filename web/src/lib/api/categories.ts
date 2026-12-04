import type { ApiClient, Category, Subcategory } from "@/lib/api/types";

export function getCategories(api: ApiClient): Promise<Category[]> {
  return api.request<Category[]>("/categories", { method: "GET" });
}

export function getSubcategories(
  api: ApiClient,
  categoryCode: string,
): Promise<Subcategory[]> {
  return api.request<Subcategory[]>(
    `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
    { method: "GET" },
  );
}
