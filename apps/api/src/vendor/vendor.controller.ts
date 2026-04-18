import { Controller, Get, Patch, Body, UseGuards, Req, Param } from '@nestjs/common';
import { VendorService } from './vendor.service';
import { ClerkGuard } from '../auth/clerk.guard';
import { UpdateVendorDto } from '@wa-commerce/types';

@Controller('vendors')
export class VendorController {
  constructor(private readonly vendorService: VendorService) {}

  @Get('me')
  @UseGuards(ClerkGuard)
  async getMe(@Req() req: { auth: { sub: string } }) {
    return this.vendorService.findByClerkUserId(req.auth.sub);
  }

  @Patch('me')
  @UseGuards(ClerkGuard)
  async updateMe(
    @Req() req: { auth: { sub: string } },
    @Body() dto: UpdateVendorDto,
  ) {
    const vendor = await this.vendorService.findByClerkUserId(req.auth.sub);
    return this.vendorService.update(vendor.id, dto);
  }

  @Get('by-slug/:slug')
  async getBySlug(@Param('slug') slug: string) {
    return this.vendorService.findBySlugWithCategory(slug);
  }
}
