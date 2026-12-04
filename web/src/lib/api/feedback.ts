import { toast } from "sonner";

import { isApiError } from "@/lib/api/client";

export function apiErrorMessage(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback;
}

export function toastSuccess(title: string, description?: string) {
  toast.success(title, { description });
}

export function toastApiError(
  error: unknown,
  fallback = "Ocurrió un error inesperado.",
) {
  const title = isApiError(error)
    ? error.kind === "network"
      ? "No se pudo conectar"
      : error.kind === "config"
        ? "Configuración incompleta"
        : error.status !== null && error.status >= 500
          ? "Error inesperado"
          : "No se pudo completar la acción"
    : "Error";

  toast.error(title, {
    description: apiErrorMessage(error, fallback),
  });
}
