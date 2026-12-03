export interface RawCsvRow {
  rowNumber: number;
  fields: string[];
  rawLine: string;
  reconstructed: boolean;
  error: string | null;
}
