import type {
  ApiClient,
  DeleteProductResponse,
  Product,
} from "@/lib/api/types";

export function getProducts(api: ApiClient): Promise<Product[]> {
  return api.request<Product[]>("/products", { method: "GET" });
}

export function getProduct(api: ApiClient, id: number): Promise<Product> {
  return api.request<Product>(`/products/${id}`, { method: "GET" });
}

/**
 * Elimina un producto. El contrato exige un GET con efecto secundario
 * (`GET /products/:id/delete`); el token viaja en `Authorization: Bearer`
 * porque la petición no tiene body. El caller debe validar el `id`.
 */
export function deleteProduct(
  api: ApiClient,
  id: number,
): Promise<DeleteProductResponse> {
  return api.request<DeleteProductResponse>(`/products/${id}/delete`, {
    method: "GET",
  });
}
