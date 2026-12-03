import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCsvFile } from './csv-parser.js';
import { processRows } from './row-processor.js';
import type { ProcessedRow } from './types.js';

const csvPath = fileURLToPath(
  new URL('../../../data/productos.csv', import.meta.url),
);
const rows = processRows(parseCsvFile(csvPath));

function only(sourceId: number): ProcessedRow {
  const matches = rows.filter((row) => row.sourceId === sourceId);

  expect(matches).toHaveLength(1);

  return matches[0];
}

describe('row-processor', () => {
  it('classifies the 120 rows with the expected counts', () => {
    const counts = rows.reduce<Record<string, number>>((accumulator, row) => {
      accumulator[row.status] = (accumulator[row.status] ?? 0) + 1;
      return accumulator;
    }, {});

    expect(rows).toHaveLength(120);
    expect(counts).toEqual({ loaded: 106, corrected: 6, rejected: 8 });
  });

  it('rejects the exact duplicate of Id 2 and keeps Id 50 twice', () => {
    const id2 = rows.filter((row) => row.sourceId === 2);
    const id50 = rows.filter((row) => row.sourceId === 50);

    expect(id2.map((row) => row.status)).toEqual(['loaded', 'rejected']);
    expect(id2[1].reason).toContain('Duplicado exacto del Id 2');
    expect(id50.map((row) => row.status)).toEqual(['loaded', 'loaded']);
    expect(new Set(id50.map((row) => row.normalized.upcCode)).size).toBe(2);
  });

  it('rejects duplicate, scientific and non-numeric UPCs', () => {
    expect(only(101).status).toBe('rejected');
    expect(only(101).reason).toContain('731135748917');
    expect(only(101).reason).toContain('Id 9');

    expect(only(102).status).toBe('loaded');
    expect(only(102).normalized.upcCode).toBe(10433218194n);

    expect(only(103).status).toBe('rejected');
    expect(only(103).reason).toContain('010433218194');
    expect(only(103).reason).toContain('Id 102');

    expect(only(104).status).toBe('rejected');
    expect(only(104).reason).toContain('notación científica');

    expect(only(105).status).toBe('rejected');
    expect(only(105).reason).toContain('no numérico');
  });

  it('rejects inconsistent or missing category data', () => {
    expect(only(112).status).toBe('rejected');
    expect(only(112).reason).toBe('LAC-LEC pertenece a LAC, no a BEB');
    expect(only(113).status).toBe('rejected');
    expect(only(113).reason).toBe('CategoryCode vacío');
    expect(only(114).status).toBe('rejected');
    expect(only(114).reason).toBe('SubCategoryCode vacío');
  });

  it('records the expected corrections', () => {
    const id107 = only(107);
    expect(id107.status).toBe('corrected');
    expect(id107.normalized.upcCode).toBe(863794026546n);
    expect(id107.corrections).toContain('UPC con espacios: trim');

    const id108 = only(108);
    expect(id108.status).toBe('corrected');
    expect(id108.normalized.categoryCode).toBe('LAC');
    expect(id108.normalized.subCategoryCode).toBe('LAC-YOG');
    expect(id108.corrections).toContain(
      'CategoryCode/SubCategoryCode en minúsculas: upper',
    );

    const id111 = only(111);
    expect(id111.status).toBe('corrected');
    expect(id111.normalized.upcDescription).toBeNull();
    expect(id111.corrections).toContain('UpcDescription vacía: NULL');

    const id115 = only(115);
    expect(id115.status).toBe('corrected');
    expect(id115.normalized.dateAdded).toBeNull();
    expect(id115.corrections).toContain('DateAdded inexistente: NULL');

    const id116 = only(116);
    expect(id116.status).toBe('corrected');
    expect(id116.normalized.dateAdded?.toISOString()).toBe(
      '2026-03-15T10:00:00.000Z',
    );
    expect(id116.corrections[0]).toContain('DateAdded no ISO');

    const id118 = only(118);
    expect(id118.status).toBe('corrected');
    expect(id118.normalized.upcCode).toBe(930103105183n);
    expect(id118.normalized.upcDescription).toBe(
      'Cereal Maíz Azucarado 500g, Pack 2',
    );
    expect(id118.corrections).toContain(
      'Coma sin comillas: descripción reconstruida',
    );
  });

  it('loads Id 117 with a warning instead of rejecting it', () => {
    const id117 = only(117);

    expect(id117.status).toBe('loaded');
    expect(id117.normalized.dateAdded?.toISOString()).toBe(
      '2026-06-20T10:00:00.000Z',
    );
    expect(id117.normalized.updatedDate?.toISOString()).toBe(
      '2026-01-05T09:00:00.000Z',
    );
    expect(id117.warnings).toContain(
      'UpdatedDate anterior a DateAdded; se conservan ambas',
    );
    expect(id117.reason).toContain('UpdatedDate anterior a DateAdded');
  });
});
