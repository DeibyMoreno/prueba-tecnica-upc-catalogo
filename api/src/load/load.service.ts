import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { resolve } from 'node:path';
import { PrismaService } from '../prisma/prisma.service.js';
import { writeCatalog } from './catalog-writer.js';
import { parseCsvFile } from './csv-parser.js';
import { writeProducts } from './product-writer.js';
import { processRows } from './row-processor.js';
import { writeStaging } from './staging-writer.js';
import { buildSummary, type LoadSummary } from './summary.js';
import { seedUsers } from './user-seeder.js';

const DEFAULT_CSV_PATH = '../data/productos.csv';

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

    const { categories, subcategories, products, users, staging } =
      await this.prisma.$transaction(
        async (tx) => {
          const catalog = await writeCatalog(tx, rows);
          const productResult = await writeProducts(
            tx,
            rows,
            catalog.subCategoryIds,
          );
          const userResult = await seedUsers(tx);
          const stagingResult = await writeStaging(
            tx,
            rows,
            productResult.productIdsByRowNumber,
          );

          return {
            categories: catalog.categories,
            subcategories: catalog.subcategories,
            products: productResult.counts,
            users: userResult,
            staging: stagingResult,
          };
        },
        { maxWait: 10_000, timeout: 60_000 },
      );

    const finishedAt = new Date();
    const summary = buildSummary({
      csvPath,
      startedAt,
      finishedAt,
      rows,
      staging,
      categories,
      subcategories,
      products,
      users,
    });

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
