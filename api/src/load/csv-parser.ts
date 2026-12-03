import { readFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import type { RawCsvRow } from './types.js';

const EXPECTED_COLUMNS = 9;
const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/;

interface CsvParseEntry {
  record: string[];
  info: { raw: string };
}

export function parseCsvFile(filePath: string): RawCsvRow[] {
  return parseCsvContent(readFileSync(filePath, 'utf8'));
}

export function parseCsvContent(content: string): RawCsvRow[] {
  const records = parse(content, {
    bom: true,
    from_line: 2,
    skip_empty_lines: true,
    relax_column_count: true,
    info: true,
    raw: true,
  }) as unknown as CsvParseEntry[];

  return records.map((entry, index) =>
    normalizeCsvRecord(entry.record, entry.info.raw, index + 1),
  );
}

export function normalizeCsvRecord(
  record: string[],
  rawLine: string,
  rowNumber: number,
): RawCsvRow {
  const cleanedRawLine = rawLine.replace(/\r?\n$/, '');

  if (record.length === EXPECTED_COLUMNS) {
    return {
      rowNumber,
      fields: record,
      rawFields: record,
      rawLine: cleanedRawLine,
      reconstructed: false,
      error: null,
    };
  }

  if (record.length === EXPECTED_COLUMNS + 1) {
    const merged = [record[0], `${record[1]},${record[2]}`, ...record.slice(3)];

    if (isReconstructableRow(merged)) {
      return {
        rowNumber,
        fields: merged,
        rawFields: record,
        rawLine: cleanedRawLine,
        reconstructed: true,
        error: null,
      };
    }
  }

  return {
    rowNumber,
    fields: record,
    rawFields: record,
    rawLine: cleanedRawLine,
    reconstructed: false,
    error: `Número de columnas inesperado (${record.length})`,
  };
}

function isReconstructableRow(fields: string[]): boolean {
  const upcCode = fields[2]?.trim() ?? '';
  const categoryCode = fields[3]?.trim() ?? '';
  const subCategoryCode = fields[4]?.trim() ?? '';
  const dateAdded = fields[5]?.trim() ?? '';
  const updatedDate = fields[6]?.trim() ?? '';

  return (
    /^\d{12}$/.test(upcCode) &&
    categoryCode.length > 0 &&
    subCategoryCode.length > 0 &&
    isIsoDateOrEmpty(dateAdded) &&
    isIsoDateOrEmpty(updatedDate)
  );
}

function isIsoDateOrEmpty(value: string): boolean {
  return value.length === 0 || isValidIsoDate(value);
}

function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_PATTERN.exec(value);

  if (!match) {
    return false;
  }

  const [, year, month, day, hour, minute, second] = match.map(Number);
  const date = new Date(Date.UTC(year, month - 1, day, hour, minute, second));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}
