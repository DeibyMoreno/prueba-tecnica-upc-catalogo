import type { Prisma } from '../generated/prisma/client.js';
import type { ProcessedRow } from './types.js';

export interface ProductCounts {
  created: number;
  updated: number;
  unchanged: number;
  total: number;
}

export interface ProductWriteResult {
  counts: ProductCounts;
  productIdsByRowNumber: Map<number, number>;
}

interface ProductData {
  upcDescription: string | null;
  sourceId: number | null;
  subCategoryId: number;
  dateAdded: Date | null;
  updatedDate: Date | null;
  addedBy: string | null;
  modifiedBy: string | null;
}

interface ExistingProduct extends ProductData {
  id: number;
  upcCode: bigint;
}

export async function writeProducts(
  tx: Prisma.TransactionClient,
  rows: ProcessedRow[],
  subCategoryIds: Map<string, number>,
): Promise<ProductWriteResult> {
  const validRows = rows.filter((row) => row.status !== 'rejected');
  const upcCodes = validRows
    .map((row) => row.normalized.upcCode)
    .filter((upcCode): upcCode is bigint => upcCode !== null);

  const existingProducts =
    upcCodes.length > 0
      ? await tx.product.findMany({
          where: { upcCode: { in: upcCodes } },
          select: {
            id: true,
            upcCode: true,
            upcDescription: true,
            sourceId: true,
            subCategoryId: true,
            dateAdded: true,
            updatedDate: true,
            addedBy: true,
            modifiedBy: true,
          },
        })
      : [];

  const existingByUpc = new Map(
    existingProducts.map((product) => [product.upcCode, product]),
  );
  const counts: ProductCounts = {
    created: 0,
    updated: 0,
    unchanged: 0,
    total: validRows.length,
  };
  const productIdsByRowNumber = new Map<number, number>();

  for (const row of validRows) {
    const upcCode = row.normalized.upcCode;
    const subCategoryCode = row.normalized.subCategoryCode;

    if (upcCode === null || !subCategoryCode) {
      throw new Error(`Fila ${row.rowNumber} sin UPC o subcategoría`);
    }

    const subCategoryId = subCategoryIds.get(subCategoryCode);

    if (subCategoryId === undefined) {
      throw new Error(`No se encontró la subcategoría ${subCategoryCode}`);
    }

    const data: ProductData = {
      upcDescription: row.normalized.upcDescription,
      sourceId: row.sourceId,
      subCategoryId,
      dateAdded: row.normalized.dateAdded,
      updatedDate: row.normalized.updatedDate,
      addedBy: row.normalized.addedBy,
      modifiedBy: row.normalized.modifiedBy,
    };

    const existing = existingByUpc.get(upcCode);

    if (existing === undefined) {
      const created = await tx.product.create({
        data: { upcCode, ...data },
        select: { id: true },
      });
      counts.created += 1;
      productIdsByRowNumber.set(row.rowNumber, created.id);
      continue;
    }

    if (productMatches(existing, data)) {
      counts.unchanged += 1;
      productIdsByRowNumber.set(row.rowNumber, existing.id);
      continue;
    }

    const updated = await tx.product.update({
      where: { id: existing.id },
      data,
      select: { id: true },
    });
    counts.updated += 1;
    productIdsByRowNumber.set(row.rowNumber, updated.id);
  }

  return { counts, productIdsByRowNumber };
}

function productMatches(
  existing: ExistingProduct,
  data: ProductData,
): boolean {
  return (
    existing.upcDescription === data.upcDescription &&
    existing.sourceId === data.sourceId &&
    existing.subCategoryId === data.subCategoryId &&
    sameDate(existing.dateAdded, data.dateAdded) &&
    sameDate(existing.updatedDate, data.updatedDate) &&
    existing.addedBy === data.addedBy &&
    existing.modifiedBy === data.modifiedBy
  );
}

function sameDate(a: Date | null, b: Date | null): boolean {
  if (a === null || b === null) {
    return a === b;
  }

  return a.getTime() === b.getTime();
}
