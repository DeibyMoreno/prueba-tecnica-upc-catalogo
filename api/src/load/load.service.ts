import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resolve } from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';
import { writeCatalog, type EntityCounts } from './catalog-writer.js';
import { parseCsvFile } from './csv-parser.js';
import { writeProducts, type ProductCounts } from './product-writer.js';
import { processRows } from './row-processor.js';
import { seedUsers, type UserSeedResult } from './user-seeder.js';
import type { ProcessedRow } from './types.js';

const DEFAULT_CSV_PATH = '../data/productos.csv';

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
}

@Injectable()
export class LoadService {
  private readonly logger = new Logger(LoadService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async run(): Promise<LoadSummary> {
    const startedAt = new Date();
    const csvPath = this.resolveCsvPath();
    const rows = processRows(parseCsvFile(csvPath));

    const { categories, subcategories, products, users } =
      await this.prisma.$transaction(
        async (tx) => {
          const catalog = await writeCatalog(tx, rows);
          const productResult = await writeProducts(
            tx,
            rows,
            catalog.subCategoryIds,
          );
          const userResult = await seedUsers(tx);

          return {
            categories: catalog.categories,
            subcategories: catalog.subcategories,
            products: productResult.counts,
            users: userResult,
          };
        },
        { maxWait: 10_000, timeout: 60_000 },
      );

    const finishedAt = new Date();
    const summary: LoadSummary = {
      ok: true,
      csvPath,
      startedAt: startedAt.toISOString(),
      finishedAt: finishedAt.toISOString(),
      durationMs: finishedAt.getTime() - startedAt.getTime(),
      rows: summarizeRows(rows),
      categories,
      subcategories,
      products,
      users,
    };

    this.logger.log(`CSV: ${csvPath}`);
    this.logger.log(
      `Filas: ${summary.rows.total} total | ${summary.rows.loaded} loaded | ${summary.rows.corrected} corrected | ${summary.rows.rejected} rejected`,
    );
    this.logger.log(
      `Catálogo: ${summary.categories.total} categorías (${summary.categories.created} nuevas), ${summary.subcategories.total} subcategorías (${summary.subcategories.created} nuevas), ${summary.products.total} productos (${summary.products.created} nuevos, ${summary.products.updated} actualizados, ${summary.products.unchanged} sin cambios)`,
    );
    this.logger.log(
      `Usuarios: ${summary.users.created} nuevos, ${summary.users.updated} actualizados, ${summary.users.unchanged} sin cambios`,
    );
    this.logger.log(`Carga completada en ${summary.durationMs} ms`);

    return summary;
  }

  private resolveCsvPath(): string {
    const configuredPath =
      this.configService.get<string>('CSV_PATH') ?? DEFAULT_CSV_PATH;

    return resolve(process.cwd(), configuredPath);
  }
}

function summarizeRows(rows: ProcessedRow[]): LoadSummary['rows'] {
  const summary: LoadSummary['rows'] = {
    total: rows.length,
    loaded: 0,
    corrected: 0,
    rejected: 0,
    pending: 0,
  };

  for (const row of rows) {
    if (row.status === 'loaded') {
      summary.loaded += 1;
    } else if (row.status === 'corrected') {
      summary.corrected += 1;
    } else {
      summary.rejected += 1;
    }
  }

  return summary;
}
