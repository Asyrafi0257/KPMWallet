import { BadRequestException, Body, Controller, Delete, ForbiddenException, Get, Param, ParseIntPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ItemsService } from './items.service';

@Controller('items')
@UseGuards(JwtAuthGuard)
export class ItemsController {
  constructor(private readonly itemsService: ItemsService) {}

  @Get()
  findAll(@Req() request: { user: { userId: number; role: string } }) {
    this.requireVendor(request.user.role);
    return this.itemsService.findAll(request.user.userId);
  }

  @Get('manage')
  findAllForManagement(@Req() request: { user: { userId: number; role: string } }) {
    this.requireVendor(request.user.role);
    return this.itemsService.findAllForManagement(request.user.userId);
  }

  @Post()
  createItem(@Req() request: { user: { userId: number; role: string } }, @Body() body: unknown) {
    this.requireVendor(request.user.role);
    return this.itemsService.createItem(request.user.userId, this.validateItem(body));
  }

  @Patch(':id')
  updateItem(
    @Req() request: { user: { userId: number; role: string } },
    @Param('id', ParseIntPipe) id: number,
    @Body() body: unknown,
  ) {
    this.requireVendor(request.user.role);
    return this.itemsService.updateItem(request.user.userId, id, this.validateItem(body));
  }

  @Delete(':id')
  deleteItem(
    @Req() request: { user: { userId: number; role: string } },
    @Param('id', ParseIntPipe) id: number,
  ) {
    this.requireVendor(request.user.role);
    return this.itemsService.deleteItem(request.user.userId, id);
  }

  @Post('import')
  importItems(@Req() request: { user: { userId: number; role: string } }, @Body() body: { items?: unknown }) {
    this.requireVendor(request.user.role);
    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 1000) {
      throw new BadRequestException('Import must contain between 1 and 1000 items.');
    }

    const rows = body.items.map((value: any, index) => {
      const name = String(value?.name ?? '').trim();
      const category = String(value?.category ?? '').trim();
      const sub_category = String(value?.sub_category ?? '').trim();
      const description = String(value?.description ?? '').trim();
      const stock = Number(value?.stock);
      const price = Number(value?.price);
      if (!name || name.length > 120 || !Number.isInteger(stock) || stock < 0 || !Number.isFinite(price) || price < 0 || category.length > 100 || sub_category.length > 100 || description.length > 160) {
        throw new BadRequestException(`Invalid item data at row ${index + 1}.`);
      }
      return { name, stock, price, category, sub_category, description };
    });

    return this.itemsService.importItems(request.user.userId, rows);
  }

  private requireVendor(role: string) {
    if (role !== 'Vendor') throw new ForbiddenException('Only vendors can manage items.');
  }

  private validateItem(value: unknown) {
    const item = value as Record<string, unknown> | null;
    const name = String(item?.name ?? '').trim();
    const category = String(item?.category ?? '').trim();
    const sub_category = String(item?.sub_category ?? '').trim();
    const description = String(item?.description ?? '').trim();
    const stock = Number(item?.stock);
    const price = Number(item?.price);
    const isAidEligible = item?.is_aid_eligible;
    if (!name || name.length > 120 || !Number.isInteger(stock) || stock < 0 || !Number.isFinite(price) || price < 0 || category.length > 100 || sub_category.length > 100 || description.length > 160 || (isAidEligible !== undefined && typeof isAidEligible !== 'boolean')) {
      throw new BadRequestException('Item name, stock, price, category, or description is invalid.');
    }
    return { name, stock, price, category, sub_category, description, is_aid_eligible: isAidEligible as boolean | undefined };
  }
}
