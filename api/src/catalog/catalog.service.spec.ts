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
});
