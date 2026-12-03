import { describe, expect, it } from 'vitest';
import {
  serializeProduct,
  toIsoUtc,
  toUpcString,
  type ProductRecord,
} from './product.serializer.js';

const record: ProductRecord = {
  id: 42,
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

describe('product serializer', () => {
  it('pads the UPC to 12 digits and keeps the leading zero', () => {
    expect(toUpcString(10433218194n)).toBe('010433218194');
    expect(toUpcString(863794026546n)).toBe('863794026546');
  });

  it('formats dates as UTC ISO 8601 without milliseconds', () => {
    expect(toIsoUtc(new Date('2026-01-15T14:30:00.000Z'))).toBe(
      '2026-01-15T14:30:00Z',
    );
    expect(toIsoUtc(new Date('2026-01-15T14:30:00.123Z'))).toBe(
      '2026-01-15T14:30:00Z',
    );
    expect(toIsoUtc(null)).toBeNull();
  });

  it('serializes a product with flat category codes', () => {
    expect(serializeProduct(record)).toEqual({
      id: 42,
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

  it('keeps null fields explicit and serializes without BigInt errors', () => {
    const response = serializeProduct({
      ...record,
      upcCode: 1n,
      upcDescription: null,
      sourceId: null,
      dateAdded: null,
      updatedDate: null,
      addedBy: null,
      modifiedBy: null,
    });

    expect(response).toEqual({
      id: 42,
      upcCode: '000000000001',
      upcDescription: null,
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      dateAdded: null,
      updatedDate: null,
      addedBy: null,
      modifiedBy: null,
      sourceId: null,
    });
    expect(() => JSON.stringify(response)).not.toThrow();
  });
});
