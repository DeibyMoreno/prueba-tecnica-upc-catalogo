import type { EntityCounts } from './catalog-writer.js';
import type { ProductCounts } from './product-writer.js';
import type { StagingWriteResult } from './staging-writer.js';
import type { ProcessedRow } from './types.js';
import type { UserSeedResult } from './user-seeder.js';

export interface RowIssue {
  rowNumber: number;
  sourceId: number | null;
  reason: string;
}

export interface LoadSummary {
  ok: boolean;
  csvPath: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  rows: {
    total: number;
    loaded: number;
    corrected: number;
    rejected: number;
    pending: number;
  };
  categories: EntityCounts;
  subcategories: EntityCounts;
  products: ProductCounts;
  users: UserSeedResult;
  rejected: RowIssue[];
  corrected: RowIssue[];
  warnings: RowIssue[];
}

export interface SummaryInput {
  csvPath: string;
  startedAt: Date;
  finishedAt: Date;
  rows: ProcessedRow[];
  staging: StagingWriteResult;
  categories: EntityCounts;
  subcategories: EntityCounts;
  products: ProductCounts;
  users: UserSeedResult;
}

export function buildSummary(input: SummaryInput): LoadSummary {
  return {
    ok: true,
    csvPath: input.csvPath,
    startedAt: input.startedAt.toISOString(),
    finishedAt: input.finishedAt.toISOString(),
    durationMs: input.finishedAt.getTime() - input.startedAt.getTime(),
    rows: {
      total: input.staging.total,
      loaded: input.staging.byStatus.loaded,
      corrected: input.staging.byStatus.corrected,
      rejected: input.staging.byStatus.rejected,
      pending: 0,
    },
    categories: input.categories,
    subcategories: input.subcategories,
    products: input.products,
    users: input.users,
    rejected: input.rows
      .filter((row) => row.status === 'rejected')
      .map(toIssue),
    corrected: input.rows
      .filter((row) => row.status === 'corrected')
      .map(toIssue),
    warnings: input.rows
      .filter((row) => row.warnings.length > 0)
      .map(toIssue),
  };
}

function toIssue(row: ProcessedRow): RowIssue {
  return {
    rowNumber: row.rowNumber,
    sourceId: row.sourceId,
    reason: row.reason ?? row.warnings.join('; '),
  };
}
