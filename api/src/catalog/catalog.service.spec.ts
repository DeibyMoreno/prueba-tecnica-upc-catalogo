import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import { CatalogService } from './catalog.service.js';

function createService(rows: { code: string }[]): CatalogService {
  const findMany = vi.fn().mockResolvedValue(rows);
  const prisma = {
    category: { findMany },
  } as unknown as PrismaService;

  return new CatalogService(prisma);
}

function createSubCategoryService(
  categories: Record<string, string[]>,
): CatalogService {
  const findFirst = vi.fn(
    async (args: { where: { code: { equals: string } } }) => {
      const requested = args.where.code.equals.trim().toUpperCase();
      const subCategories = categories[requested];

      if (subCategories === undefined) {
        return null;
      }

      return {
        subCategories: subCategories.map((code) => ({ code })),
      };
    },
  );
  const prisma = {
    category: { findFirst },
  } as unknown as PrismaService;

  return new CatalogService(prisma);
}

describe('CatalogService', () => {
  it('returns categories as code/name pairs', async () => {
    const service = createService([{ code: 'BEB' }, { code: 'LAC' }]);

    await expect(service.findCategories()).resolves.toEqual([
      { code: 'BEB', name: 'BEB' },
      { code: 'LAC', name: 'LAC' },
    ]);
  });

  it('returns an empty list when there are no categories', async () => {
    const service = createService([]);

    await expect(service.findCategories()).resolves.toEqual([]);
  });

  describe('findSubCategories', () => {
    it('returns subcategories as code/name pairs ignoring case and whitespace', async () => {
      const service = createSubCategoryService({
        LAC: ['LAC-LEC', 'LAC-QUE', 'LAC-YOG'],
      });

      await expect(service.findSubCategories(' lac ')).resolves.toEqual([
        { code: 'LAC-LEC', name: 'LAC-LEC' },
        { code: 'LAC-QUE', name: 'LAC-QUE' },
        { code: 'LAC-YOG', name: 'LAC-YOG' },
      ]);
    });

    it('returns an empty list when the category has no subcategories', async () => {
      const service = createSubCategoryService({ BEB: [] });

      await expect(service.findSubCategories('BEB')).resolves.toEqual([]);
    });

    it('throws NotFoundException when the category does not exist', async () => {
      const service = createSubCategoryService({});
      const result = service.findSubCategories('XXX');

      await expect(result).rejects.toBeInstanceOf(NotFoundException);
      await expect(result).rejects.toThrow('Categoría XXX no encontrada');
    });
  });
});
