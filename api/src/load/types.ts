export type RowStatus = 'loaded' | 'corrected' | 'rejected';

export interface RawCsvRow {
  rowNumber: number;
  fields: string[];
  rawFields: string[];
  rawLine: string;
  reconstructed: boolean;
  error: string | null;
}

export interface ProcessedRow {
  rowNumber: number;
  sourceId: number | null;
  raw: {
    fields: string[];
    rawFields: string[];
    rawLine: string;
    reconstructed: boolean;
  };
  normalized: {
    upcDescription: string | null;
    upcCode: bigint | null;
    categoryCode: string | null;
    subCategoryCode: string | null;
    dateAdded: Date | null;
    updatedDate: Date | null;
    addedBy: string | null;
    modifiedBy: string | null;
  };
  status: RowStatus;
  reason: string | null;
  corrections: string[];
  warnings: string[];
}
