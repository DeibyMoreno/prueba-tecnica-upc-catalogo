import { toast } from "sonner";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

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

export function applyApiFieldError<T extends FieldValues>(
  form: UseFormReturn<T>,
  error: unknown,
  fields: readonly Path<T>[],
): boolean {
  if (!isApiError(error)) {
    return false;
  }
  if (error.status !== 400 && error.status !== 409) {
    return false;
  }

  const message = error.message;
  const known = new Set(fields.map((field) => String(field)));

  const assign = (field: string, detail: string): boolean => {
    if (!known.has(field)) {
      return false;
    }
    form.setError(field as Path<T>, { type: "server", message: detail });
    return true;
  };

  for (const field of fields) {
    const name = String(field);
    if (message.startsWith(name)) {
      return assign(name, message);
    }
  }

  if (message.startsWith("La categoría")) {
    return assign("categoryCode", message);
  }
  if (message.startsWith("La subcategoría")) {
    return assign("subCategoryCode", message);
  }
  if (message.startsWith("El upcCode")) {
    return assign("upcCode", message);
  }

  return false;
}

