import type { ProcessedRow, RawCsvRow } from './types.js';

const EXPECTED_COLUMNS = 9;
const ID_SIGNATURE_SEPARATOR = '\u001f';
const SCIENTIFIC_NOTATION_PATTERN = /^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/;
const ISO_DATE_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?Z$/;
const SLASH_DATE_PATTERN = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/;

interface ProcessingState {
  subCategoryToCategory: Map<string, string>;
  seenIds: Map<number, Set<string>>;
  seenUpcs: Map<bigint, { sourceId: number; rawUpc: string }>;
}

export function processRows(rows: RawCsvRow[]): ProcessedRow[] {
  const state: ProcessingState = {
    subCategoryToCategory: buildSubCategoryMap(rows),
    seenIds: new Map(),
    seenUpcs: new Map(),
  };

  return rows.map((row) => processRow(row, state));
}

function processRow(row: RawCsvRow, state: ProcessingState): ProcessedRow {
  const result = createProcessedRow(row);

  if (row.error) {
    return reject(result, row.error);
  }

  if (row.fields.length !== EXPECTED_COLUMNS) {
    return reject(
      result,
      `Número de columnas inesperado (${row.fields.length})`,
    );
  }

  if (row.reconstructed) {
    result.corrections.push('Coma sin comillas: descripción reconstruida');
  }

  const fields = row.fields.map((field) => field.trim());
  const sourceId = parseSourceId(fields[0]);

  if (sourceId === null) {
    return reject(result, 'Id inválido');
  }

  result.sourceId = sourceId;

  const signature = fields.join(ID_SIGNATURE_SEPARATOR);
  const signatures = state.seenIds.get(sourceId) ?? new Set<string>();

  if (signatures.has(signature)) {
    return reject(result, `Duplicado exacto del Id ${sourceId}`);
  }

  signatures.add(signature);
  state.seenIds.set(sourceId, signatures);

  const rawCategory = fields[3];
  const rawSubCategory = fields[4];
  const categoryCode = rawCategory.toUpperCase();
  const subCategoryCode = rawSubCategory.toUpperCase();

  if (categoryCode.length === 0) {
    return reject(result, 'CategoryCode vacío');
  }

  if (subCategoryCode.length === 0) {
    return reject(result, 'SubCategoryCode vacío');
  }

  const expectedCategory = state.subCategoryToCategory.get(subCategoryCode);

  if (
    expectedCategory !== undefined &&
    expectedCategory !== categoryCode
  ) {
    return reject(
      result,
      `${subCategoryCode} pertenece a ${expectedCategory}, no a ${categoryCode}`,
    );
  }

  result.normalized.categoryCode = categoryCode;
  result.normalized.subCategoryCode = subCategoryCode;

  if (rawCategory !== categoryCode || rawSubCategory !== subCategoryCode) {
    result.corrections.push(
      'CategoryCode/SubCategoryCode en minúsculas: upper',
    );
  }

  const rawUpc = fields[2];

  if (rawUpc.length === 0) {
    return reject(result, 'UpcCode vacío');
  }

  if (SCIENTIFIC_NOTATION_PATTERN.test(rawUpc)) {
    return reject(
      result,
      'UPC en notación científica; no se adivina el valor',
    );
  }

  if (!/^\d+$/.test(rawUpc)) {
    return reject(result, 'UPC con carácter no numérico');
  }

  const upcCode = BigInt(rawUpc);
  const existingUpc = state.seenUpcs.get(upcCode);

  if (existingUpc !== undefined) {
    return reject(
      result,
      `UPC numérico duplicado de ${existingUpc.rawUpc} (Id ${existingUpc.sourceId})`,
    );
  }

  if (!/^\d{12}$/.test(rawUpc)) {
    return reject(result, 'UPC debe tener 12 dígitos');
  }

  state.seenUpcs.set(upcCode, { sourceId, rawUpc });
  result.normalized.upcCode = upcCode;

  if (row.fields[2] !== rawUpc) {
    result.corrections.push('UPC con espacios: trim');
  }

  const description = fields[1];

  if (description.length === 0) {
    result.corrections.push('UpcDescription vacía: NULL');
  } else {
    result.normalized.upcDescription = description;
  }

  result.normalized.dateAdded = parseDate(fields[5], 'DateAdded', result);
  result.normalized.updatedDate = parseDate(
    fields[6],
    'UpdatedDate',
    result,
  );
  result.normalized.addedBy = emptyToNull(fields[7]);
  result.normalized.modifiedBy = emptyToNull(fields[8]);

  if (
    result.normalized.dateAdded !== null &&
    result.normalized.updatedDate !== null &&
    result.normalized.updatedDate.getTime() <
      result.normalized.dateAdded.getTime()
  ) {
    result.warnings.push(
      'UpdatedDate anterior a DateAdded; se conservan ambas',
    );
  }

  if (result.corrections.length > 0) {
    result.status = 'corrected';
    result.reason = result.corrections.join('; ');
  } else if (result.warnings.length > 0) {
    result.status = 'loaded';
    result.reason = result.warnings.join('; ');
  }

  return result;
}

function createProcessedRow(row: RawCsvRow): ProcessedRow {
  return {
    rowNumber: row.rowNumber,
    sourceId: null,
    raw: {
      fields: row.fields,
      rawFields: row.rawFields,
      rawLine: row.rawLine,
      reconstructed: row.reconstructed,
    },
    normalized: {
      upcDescription: null,
      upcCode: null,
      categoryCode: null,
      subCategoryCode: null,
      dateAdded: null,
      updatedDate: null,
      addedBy: null,
      modifiedBy: null,
    },
    status: 'loaded',
    reason: null,
    corrections: [],
    warnings: [],
  };
}

function reject(row: ProcessedRow, reason: string): ProcessedRow {
  row.status = 'rejected';
  row.reason = reason;
  return row;
}

function buildSubCategoryMap(rows: RawCsvRow[]): Map<string, string> {
  const map = new Map<string, string>();

  for (const row of rows) {
    if (row.error || row.fields.length !== EXPECTED_COLUMNS) {
      continue;
    }

    const categoryCode = row.fields[3]?.trim().toUpperCase() ?? '';
    const subCategoryCode = row.fields[4]?.trim().toUpperCase() ?? '';

    if (
      categoryCode.length > 0 &&
      subCategoryCode.length > 0 &&
      !map.has(subCategoryCode)
    ) {
      map.set(subCategoryCode, categoryCode);
    }
  }

  return map;
}

function parseSourceId(value: string): number | null {
  if (!/^\d+$/.test(value)) {
    return null;
  }

  const sourceId = Number(value);

  return Number.isSafeInteger(sourceId) ? sourceId : null;
}

function parseDate(
  value: string,
  label: 'DateAdded' | 'UpdatedDate',
  result: ProcessedRow,
): Date | null {
  if (value.length === 0) {
    return null;
  }

  const isoDate = parseIsoDate(value);

  if (isoDate !== null) {
    return isoDate;
  }

  const slashMatch = SLASH_DATE_PATTERN.exec(value);

  if (slashMatch) {
    const [, day, month, year, hour, minute] = slashMatch.map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));

    if (isSameUtcParts(date, year, month, day, hour, minute, 0)) {
      result.corrections.push(
        `${label} no ISO: ${value} → ${date.toISOString()}`,
      );
      return date;
    }
  }

  result.corrections.push(`${label} inexistente: NULL`);

  return null;
}

function parseIsoDate(value: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(value);

  if (!match) {
    return null;
  }

  const [, year, month, day, hour, minute, second] = match.map(Number);
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return isSameUtcParts(date, year, month, day, hour, minute, second)
    ? date
    : null;
}

function isSameUtcParts(
  date: Date,
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
): boolean {
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day &&
    date.getUTCHours() === hour &&
    date.getUTCMinutes() === minute &&
    date.getUTCSeconds() === second
  );
}

function emptyToNull(value: string): string | null {
  return value.length > 0 ? value : null;
}
