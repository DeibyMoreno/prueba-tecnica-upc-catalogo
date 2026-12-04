import type { Product } from "@/lib/api/types";
import type { ProductFormValues } from "@/lib/schemas/product";

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function nowUtcIso(): string {
  const now = new Date();
  const date = `${now.getUTCFullYear()}-${pad(now.getUTCMonth() + 1)}-${pad(
    now.getUTCDate(),
  )}`;
  const time = `${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(
    now.getUTCSeconds(),
  )}`;
  return `${date}T${time}Z`;
}

export function buildCreateDefaults(user: {
  username: string;
}): ProductFormValues {
  const now = nowUtcIso();
  return {
    upcCode: "",
    upcDescription: "",
    categoryCode: "",
    subCategoryCode: "",
    dateAdded: now,
    addedBy: user.username,
    updatedDate: now,
    modifiedBy: user.username,
  };
}

export function buildEditDefaults(
  product: Product,
  user: { username: string },
): ProductFormValues {
  const now = nowUtcIso();
  return {
    upcCode: product.upcCode,
    upcDescription: product.upcDescription ?? "",
    categoryCode: product.categoryCode,
    subCategoryCode: product.subCategoryCode,
    dateAdded: product.dateAdded ?? now,
    addedBy: product.addedBy ?? "",
    updatedDate: now,
    modifiedBy: user.username,
  };
}
