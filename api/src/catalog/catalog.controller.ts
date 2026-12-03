import { Controller, Get } from '@nestjs/common';
import { CatalogService } from './catalog.service.js';
import type { CategoryResponse } from './catalog.types.js';

@Controller('categories')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findCategories(): Promise<CategoryResponse[]> {
    return this.catalogService.findCategories();
  }
}
