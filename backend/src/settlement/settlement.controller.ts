import { Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SettlementService } from './settlement.service';

@Controller('settlement')
@UseGuards(JwtAuthGuard)
export class SettlementController {
  constructor(private readonly settlementService: SettlementService) {}

  @Post('sync')
  syncSettlements(@Req() req: Request & { user: { userId: number } }) {
    return this.settlementService.syncMaturedSettlements(req.user.userId);
  }

  @Get()
  getSettlements(@Req() req: Request & { user: { userId: number } }) {
    return this.settlementService.getSettlements(req.user.userId);
  }
}
