import type { Prisma } from '../generated/prisma/client.js';
import type { ProcessedRow, RowStatus } from './types.js';

export interface StagingWriteResult {
  total: number;
  byStatus: Record<RowStatus, number>;
}

interface RawColumns {
  upcDescriptionRaw: string | null;
  upcCodeRaw: string | null;
  categoryCodeRaw: string | null;
  subCategoryCodeRaw: string | null;
  dateAddedRaw: string | null;
  updatedDateRaw: string | null;
  addedByRaw: string | null;
  modifiedByRaw: string | null;
}

export async function writeStaging(
  tx: Prisma.TransactionClient,
  rows: ProcessedRow[],
  productIdsByRowNumber: Map<number, number>,
): Promise<StagingWriteResult> {
  await tx.csvImportRow.updateMany({ data: { productId: null } });

  const byStatus: Record<RowStatus, number> = {
    loaded: 0,
    corrected: 0,
    rejected: 0,
  };

  for (const row of rows) {
    const mappedProductId =
      row.status === 'rejected'
        ? null
        : productIdsByRowNumber.get(row.rowNumber);

    if (row.status !== 'rejected' && mappedProductId === undefined) {
      throw new Error(
        `No se encontró el producto para la fila ${row.rowNumber}`,
      );
    }

    const rawData: Prisma.InputJsonValue = {
      rowNumber: row.rowNumber,
      fields: row.raw.rawFields,
      rawLine: row.raw.rawLine,
      reconstructed: row.raw.reconstructed,
    };
    const data = {
      sourceId: row.sourceId,
      ...buildRawColumns(row.raw.fields),
      rawData,
      status: row.status,
      reason: row.reason,
      productId: mappedProductId ?? null,
    };

    await tx.csvImportRow.upsert({
      where: { rowNumber: row.rowNumber },
      create: {
        rowNumber: row.rowNumber,
        ...data,
      },
      update: data,
    });

    byStatus[row.status] += 1;
  }

  return { total: rows.length, byStatus };
}

function buildRawColumns(fields: string[]): RawColumns {
  if (fields.length !== 9) {
    return {
      upcDescriptionRaw: null,
      upcCodeRaw: null,
      categoryCodeRaw: null,
      subCategoryCodeRaw: null,
      dateAddedRaw: null,
      updatedDateRaw: null,
      addedByRaw: null,
      modifiedByRaw: null,
    };
  }

  return {
    upcDescriptionRaw: emptyToNull(fields[1]),
    upcCodeRaw: emptyToNull(fields[2]),
    categoryCodeRaw: emptyToNull(fields[3]),
    subCategoryCodeRaw: emptyToNull(fields[4]),
    dateAddedRaw: emptyToNull(fields[5]),
    updatedDateRaw: emptyToNull(fields[6]),
    addedByRaw: emptyToNull(fields[7]),
    modifiedByRaw: emptyToNull(fields[8]),
  };
}

function emptyToNull(value: string): string | null {
  return value.length > 0 ? value : null;
}
