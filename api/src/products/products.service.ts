import { Injectable } from '@nestjs/common';
import {
  serializeProduct,
  type ProductResponse,
} from '../common/serializers/product.serializer.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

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
}
