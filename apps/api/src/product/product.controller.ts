import { Controller, Get, Param, Query, BadRequestException } from '@nestjs/common';
import { ProductService } from './product.service';

@Controller('products')
export class ProductController {
  constructor(private readonly productService: ProductService) {}

  @Get()
  findByVendor(@Query('vendorSlug') vendorSlug: string) {
    if (!vendorSlug) throw new BadRequestException('vendorSlug query param is required');
    return this.productService.findByVendorSlug(vendorSlug);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productService.findById(id);
  }
}
