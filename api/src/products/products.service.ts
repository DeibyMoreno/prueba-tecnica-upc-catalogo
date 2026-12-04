import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  serializeProduct,
  type ProductResponse,
} from '../common/serializers/product.serializer.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CreateProductDto } from './dto/create-product.dto.js';
import type { UpdateProductDto } from './dto/update-product.dto.js';

const productSelect = {
  id: true,
  upcCode: true,
  upcDescription: true,
  sourceId: true,
  dateAdded: true,
  updatedDate: true,
  addedBy: true,
  modifiedBy: true,
  subCategory: {
    select: {
      code: true,
      category: { select: { code: true } },
    },
  },
} satisfies Prisma.ProductSelect;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ProductResponse[]> {
    const products = await this.prisma.product.findMany({
      select: productSelect,
      orderBy: { id: 'asc' },
    });

    return products.map((product) => serializeProduct(product));
  }

  async findById(id: number): Promise<ProductResponse> {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: productSelect,
    });

    if (product === null) {
      throw new NotFoundException(`Producto ${id} no encontrado`);
    }

    return serializeProduct(product);
  }

  async create(dto: CreateProductDto): Promise<ProductResponse> {
    const subCategoryId = await this.resolveSubCategoryId(
      dto.categoryCode,
      dto.subCategoryCode,
    );
    const upcCode = BigInt(dto.upcCode);

    const existing = await this.prisma.product.findUnique({
      where: { upcCode },
      select: { id: true },
    });

    if (existing !== null) {
      throw new ConflictException(`El upcCode ${dto.upcCode} ya existe`);
    }

    try {
      const product = await this.prisma.product.create({
        data: {
          upcCode,
          upcDescription: dto.upcDescription ?? null,
          subCategoryId,
          dateAdded: toDate(dto.dateAdded),
          updatedDate: toDate(dto.updatedDate),
          addedBy: dto.addedBy ?? null,
          modifiedBy: dto.modifiedBy ?? null,
        },
        select: productSelect,
      });

      return serializeProduct(product);
    } catch (error) {
      this.rethrowPrismaError(error, dto.upcCode);
    }
  }

  async update(id: number, dto: UpdateProductDto): Promise<ProductResponse> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: { id: true, upcCode: true },
    });

    if (existing === null) {
      throw new NotFoundException(`Producto ${id} no encontrado`);
    }

    const subCategoryId = await this.resolveSubCategoryId(
      dto.categoryCode,
      dto.subCategoryCode,
    );
    const upcCode = BigInt(dto.upcCode);

    if (upcCode !== existing.upcCode) {
      const duplicate = await this.prisma.product.findUnique({
        where: { upcCode },
        select: { id: true },
      });

      if (duplicate !== null && duplicate.id !== id) {
        throw new ConflictException(`El upcCode ${dto.upcCode} ya existe`);
      }
    }

    try {
      const product = await this.prisma.product.update({
        where: { id },
        data: {
          upcCode,
          subCategoryId,
          ...(dto.upcDescription !== undefined
            ? { upcDescription: dto.upcDescription }
            : {}),
          ...(dto.dateAdded !== undefined
            ? { dateAdded: toDate(dto.dateAdded) }
            : {}),
          ...(dto.updatedDate !== undefined
            ? { updatedDate: toDate(dto.updatedDate) }
            : {}),
          ...(dto.addedBy !== undefined ? { addedBy: dto.addedBy } : {}),
          ...(dto.modifiedBy !== undefined
            ? { modifiedBy: dto.modifiedBy }
            : {}),
        },
        select: productSelect,
      });

      return serializeProduct(product);
    } catch (error) {
      this.rethrowPrismaError(error, dto.upcCode, id);
    }
  }

  async remove(id: number): Promise<{ message: string; deletedId: number }> {
    try {
      await this.prisma.product.delete({
        where: { id },
        select: { id: true },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException(`Producto ${id} no encontrado`);
      }

      throw error;
    }

    return { message: `Producto ${id} eliminado`, deletedId: id };
  }

  private rethrowPrismaError(
    error: unknown,
    upcCode: string,
    id?: number,
  ): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException(`El upcCode ${upcCode} ya existe`);
      }

      if (error.code === 'P2025' && id !== undefined) {
        throw new NotFoundException(`Producto ${id} no encontrado`);
      }
    }

    throw error;
  }

  private async resolveSubCategoryId(
    rawCategoryCode: string,
    rawSubCategoryCode: string,
  ): Promise<number> {
    const categoryCode = rawCategoryCode.trim().toUpperCase();
    const subCategoryCode = rawSubCategoryCode.trim().toUpperCase();

    const category = await this.prisma.category.findUnique({
      where: { code: categoryCode },
      select: { id: true },
    });

    if (category === null) {
      throw new BadRequestException(`La categoría ${categoryCode} no existe`);
    }

    const subCategory = await this.prisma.subCategory.findUnique({
      where: { code: subCategoryCode },
      select: { id: true, categoryId: true },
    });

    if (subCategory === null) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no existe`,
      );
    }

    if (subCategory.categoryId !== category.id) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
      );
    }

    return subCategory.id;
  }
}

function toDate(value: string | null | undefined): Date | null {
  return value === undefined || value === null ? null : new Date(value);
}
