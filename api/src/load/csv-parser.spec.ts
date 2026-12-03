import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  normalizeCsvRecord,
  parseCsvContent,
  parseCsvFile,
} from './csv-parser.js';

const csvPath = fileURLToPath(
  new URL('../../../data/productos.csv', import.meta.url),
);

describe('csv-parser', () => {
  it('reads all 120 data rows from the CSV', () => {
    const rows = parseCsvFile(csvPath);

    expect(rows).toHaveLength(120);
    expect(rows[0]).toMatchObject({
      rowNumber: 1,
      reconstructed: false,
      error: null,
    });
    expect(rows[0].fields).toHaveLength(9);
    expect(rows[0].fields[0]).toBe('1');
    expect(rows[119].rowNumber).toBe(120);
    expect(rows[119].fields[0]).toBe('100');
  });

  it('keeps commas and escaped quotes from quoted fields', () => {
    const rows = parseCsvFile(csvPath);
    const row109 = rows.find((row) => row.fields[0] === '109');
    const row110 = rows.find((row) => row.fields[0] === '110');

    expect(row109?.fields[1]).toBe('Galletas de Avena, Pasas y Miel 300g');
    expect(row109?.fields).toHaveLength(9);
    expect(row110?.fields[1]).toBe('Agua "Premium" Alcalina 600ml');
    expect(row110?.fields).toHaveLength(9);
  });

  it('reconstructs the unquoted comma of row 115 (Id 118)', () => {
    const rows = parseCsvFile(csvPath);
    const row = rows.find((candidate) => candidate.rowNumber === 115);

    expect(row).toMatchObject({
      rowNumber: 115,
      reconstructed: true,
      error: null,
    });
    expect(row?.fields).toHaveLength(9);
    expect(row?.fields[0]).toBe('118');
    expect(row?.fields[1]).toBe('Cereal Maíz Azucarado 500g, Pack 2');
    expect(row?.fields[2]).toBe('930103105183');
    expect(row?.rawFields).toHaveLength(10);
    expect(row?.rawFields[1]).toBe('Cereal Maíz Azucarado 500g');
    expect(row?.rawFields[2]).toBe(' Pack 2');
  });

  it('rejects a 10-field row that cannot be reconstructed safely', () => {
    const row = normalizeCsvRecord(
      [
        '118',
        'Cereal Maíz Azucarado 500g',
        ' Pack 2',
        '123',
        'SNK',
        'SNK-GAL',
        '2026-03-10T15:20:00Z',
        '2026-04-02T18:45:00Z',
        'jlopez',
        'jlopez',
      ],
      'raw',
      1,
    );

    expect(row.reconstructed).toBe(false);
    expect(row.error).toContain('Número de columnas inesperado');
    expect(row.fields).toHaveLength(10);
  });

  it('rejects a 10-field row with an impossible ISO date', () => {
    const row = normalizeCsvRecord(
      [
        '118',
        'Cereal Maíz Azucarado 500g',
        ' Pack 2',
        '930103105183',
        'SNK',
        'SNK-GAL',
        '2026-02-30T10:00:00Z',
        '2026-04-02T18:45:00Z',
        'jlopez',
        'jlopez',
      ],
      'raw',
      1,
    );

    expect(row.reconstructed).toBe(false);
    expect(row.error).toContain('Número de columnas inesperado');
  });

  it('tolerates a UTF-8 BOM and skips the header', () => {
    const content = [
      '\uFEFFId,UpcDescription,UpcCode,CategoryCode,SubCategoryCode,DateAdded,UpdatedDate,AddedBy,ModifiedBy',
      '1,Test Product,123456789012,BEB,BEB-AGU,2026-01-01T00:00:00Z,2026-01-02T00:00:00Z,user,user',
    ].join('\n');

    const rows = parseCsvContent(content);

    expect(rows).toHaveLength(1);
    expect(rows[0].fields[0]).toBe('1');
    expect(rows[0].fields[1]).toBe('Test Product');
  });
});
