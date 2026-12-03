import { Controller, Get, Param } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import type {
  CategoryResponse,
  SubCategoryResponse,
} from './catalog.types.js';

@Controller('categories')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findCategories(): Promise<CategoryResponse[]> {
    return this.catalogService.findCategories();
  }

  @Get(':categoryCode/subcategories')
  findSubCategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<SubCategoryResponse[]> {
    return this.catalogService.findSubCategories(categoryCode);
  }
}
