import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CategoryResponse } from './catalog.types.js';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async findCategories(): Promise<CategoryResponse[]> {
    const categories = await this.prisma.category.findMany({
      select: { code: true },
      orderBy: { code: 'asc' },
    });

    return categories.map(({ code }) => ({ code, name: code }));
  }
}
