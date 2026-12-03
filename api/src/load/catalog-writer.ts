import type { Prisma } from '../generated/prisma/client.js';
import type { ProcessedRow } from './types.js';

export interface EntityCounts {
  created: number;
  existing: number;
  total: number;
}

export interface CatalogWriteResult {
  categories: EntityCounts;
  subcategories: EntityCounts;
  categoryIds: Map<string, number>;
  subCategoryIds: Map<string, number>;
}

export async function writeCatalog(
  tx: Prisma.TransactionClient,
  rows: ProcessedRow[],
): Promise<CatalogWriteResult> {
  const categoryCodes = new Set<string>();
  const subCategoryToCategory = new Map<string, string>();

  for (const row of rows) {
    if (row.status === 'rejected') {
      continue;
    }

    const categoryCode = row.normalized.categoryCode;
    const subCategoryCode = row.normalized.subCategoryCode;

    if (!categoryCode || !subCategoryCode) {
      continue;
    }

    categoryCodes.add(categoryCode);

    if (!subCategoryToCategory.has(subCategoryCode)) {
      subCategoryToCategory.set(subCategoryCode, categoryCode);
    }
  }

  const orderedCategoryCodes = [...categoryCodes].sort();
  const orderedSubCategoryCodes = [...subCategoryToCategory.keys()].sort();

  const existingCategories = await findCategories(tx, orderedCategoryCodes);
  const existingCategoryCodes = new Set(
    existingCategories.map((category) => category.code),
  );
  const missingCategoryCodes = orderedCategoryCodes.filter(
    (code) => !existingCategoryCodes.has(code),
  );

  let categoriesCreated = 0;

  if (missingCategoryCodes.length > 0) {
    const result = await tx.category.createMany({
      data: missingCategoryCodes.map((code) => ({ code })),
      skipDuplicates: true,
    });
    categoriesCreated = result.count;
  }

  const categoryIds = new Map(
    (await findCategories(tx, orderedCategoryCodes)).map((category) => [
      category.code,
      category.id,
    ]),
  );

  const existingSubCategories = await findSubCategories(
    tx,
    orderedSubCategoryCodes,
  );
  const existingSubCategoryCodes = new Set(
    existingSubCategories.map((subCategory) => subCategory.code),
  );
  const missingSubCategoryCodes = orderedSubCategoryCodes.filter(
    (code) => !existingSubCategoryCodes.has(code),
  );

  let subCategoriesCreated = 0;

  if (missingSubCategoryCodes.length > 0) {
    const result = await tx.subCategory.createMany({
      data: missingSubCategoryCodes.map((code) => {
        const categoryCode = subCategoryToCategory.get(code);
        const categoryId = categoryCode
          ? categoryIds.get(categoryCode)
          : undefined;

        if (categoryId === undefined) {
          throw new Error(
            `No se encontró la categoría para la subcategoría ${code}`,
          );
        }

        return { code, categoryId };
      }),
      skipDuplicates: true,
    });
    subCategoriesCreated = result.count;
  }

  const subCategoryIds = new Map(
    (await findSubCategories(tx, orderedSubCategoryCodes)).map(
      (subCategory) => [subCategory.code, subCategory.id],
    ),
  );

  return {
    categories: {
      created: categoriesCreated,
      existing: orderedCategoryCodes.length - categoriesCreated,
      total: orderedCategoryCodes.length,
    },
    subcategories: {
      created: subCategoriesCreated,
      existing: orderedSubCategoryCodes.length - subCategoriesCreated,
      total: orderedSubCategoryCodes.length,
    },
    categoryIds,
    subCategoryIds,
  };
}

async function findCategories(
  tx: Prisma.TransactionClient,
  codes: string[],
): Promise<{ id: number; code: string }[]> {
  if (codes.length === 0) {
    return [];
  }

  return tx.category.findMany({
    where: { code: { in: codes } },
    select: { id: true, code: true },
  });
}

async function findSubCategories(
  tx: Prisma.TransactionClient,
  codes: string[],
): Promise<{ id: number; code: string }[]> {
  if (codes.length === 0) {
    return [];
  }

  return tx.subCategory.findMany({
    where: { code: { in: codes } },
    select: { id: true, code: true },
  });
}
