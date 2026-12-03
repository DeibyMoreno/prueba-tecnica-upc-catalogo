import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import type {
  CategoryResponse,
  SubCategoryResponse,
} from './catalog.types.js';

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

  async findSubCategories(
    categoryCode: string,
  ): Promise<SubCategoryResponse[]> {
    const code = categoryCode.trim();
    const category = await this.prisma.category.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
      select: {
        subCategories: {
          select: { code: true },
          orderBy: { code: 'asc' },
        },
      },
    });

    if (category === null) {
      throw new NotFoundException(`Categoría ${code} no encontrada`);
    }

    return category.subCategories.map(({ code: subCategoryCode }) => ({
      code: subCategoryCode,
      name: subCategoryCode,
    }));
  }
}
