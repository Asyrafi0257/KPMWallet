import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Settlement } from './settlement.entity';
import { SettlementController } from './settlement.controller';
import { SettlementService } from './settlement.service';
import { Transaction } from '../transaction/transaction.entity';
import { Vendor } from '../users/vendor.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Settlement, Transaction, Vendor])],
  controllers: [SettlementController],
  providers: [SettlementService],
})
export class SettlementModule {}
