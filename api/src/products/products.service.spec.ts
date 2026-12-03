import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ProductRecord } from '../common/serializers/product.serializer.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { ProductsService } from './products.service.js';

const product: ProductRecord = {
  id: 7,
  upcCode: 10433218194n,
  upcDescription: 'Leche Entera 1L',
  sourceId: 102,
  dateAdded: new Date('2026-01-15T14:30:00.000Z'),
  updatedDate: new Date('2026-01-20T09:15:00.123Z'),
  addedBy: 'acastro',
  modifiedBy: 'dhernandez',
  subCategory: {
    code: 'LAC-LEC',
    category: { code: 'LAC' },
  },
};

function createService(rows: ProductRecord[]): ProductsService {
  const findMany = vi.fn().mockResolvedValue(rows);
  const prisma = {
    product: { findMany },
  } as unknown as PrismaService;

  return new ProductsService(prisma);
}

function createFindByIdService(product: ProductRecord | null): ProductsService {
  const findUnique = vi.fn().mockResolvedValue(product);
  const prisma = {
    product: { findUnique },
  } as unknown as PrismaService;

  return new ProductsService(prisma);
}

describe('ProductsService', () => {
  it('serializes the product list with flat category codes', async () => {
    const service = createService([product]);

    await expect(service.findAll()).resolves.toEqual([
      {
        id: 7,
        upcCode: '010433218194',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: '2026-01-15T14:30:00Z',
        updatedDate: '2026-01-20T09:15:00Z',
        addedBy: 'acastro',
        modifiedBy: 'dhernandez',
        sourceId: 102,
      },
    ]);
  });

  it('returns an empty list when there are no products', async () => {
    const service = createService([]);

    await expect(service.findAll()).resolves.toEqual([]);
  });

  describe('findById', () => {
    it('serializes the product detail', async () => {
      const service = createFindByIdService(product);

      await expect(service.findById(7)).resolves.toEqual({
        id: 7,
        upcCode: '010433218194',
        upcDescription: 'Leche Entera 1L',
        categoryCode: 'LAC',
        subCategoryCode: 'LAC-LEC',
        dateAdded: '2026-01-15T14:30:00Z',
        updatedDate: '2026-01-20T09:15:00Z',
        addedBy: 'acastro',
        modifiedBy: 'dhernandez',
        sourceId: 102,
      });
    });

    it('throws NotFoundException when the product does not exist', async () => {
      const service = createFindByIdService(null);
      const result = service.findById(999999);

      await expect(result).rejects.toBeInstanceOf(NotFoundException);
      await expect(result).rejects.toThrow('Producto 999999 no encontrado');
    });
  });
});
