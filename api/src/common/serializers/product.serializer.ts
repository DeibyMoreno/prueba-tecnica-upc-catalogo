export interface ProductRecord {
  id: number;
  upcCode: bigint;
  upcDescription: string | null;
  sourceId: number | null;
  dateAdded: Date | null;
  updatedDate: Date | null;
  addedBy: string | null;
  modifiedBy: string | null;
  subCategory: {
    code: string;
    category: { code: string };
  };
}

export interface ProductResponse {
  id: number;
  upcCode: string;
  upcDescription: string | null;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string | null;
  updatedDate: string | null;
  addedBy: string | null;
  modifiedBy: string | null;
  sourceId: number | null;
}

export function toUpcString(value: bigint): string {
  return value.toString().padStart(12, '0');
}

export function toIsoUtc(value: Date | null): string | null {
  if (value === null) {
    return null;
  }

  return value.toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function serializeProduct(record: ProductRecord): ProductResponse {
  return {
    id: record.id,
    upcCode: toUpcString(record.upcCode),
    upcDescription: record.upcDescription,
    categoryCode: record.subCategory.category.code,
    subCategoryCode: record.subCategory.code,
    dateAdded: toIsoUtc(record.dateAdded),
    updatedDate: toIsoUtc(record.updatedDate),
    addedBy: record.addedBy,
    modifiedBy: record.modifiedBy,
    sourceId: record.sourceId,
  };
}
