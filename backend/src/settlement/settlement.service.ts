import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Settlement } from './settlement.entity';
import { Transaction } from '../transaction/transaction.entity';
import { Vendor } from '../users/vendor.entity';

type DailyQrSales = { sales_date: string; amount: string | number; transaction_count: string | number };

function nextDate(dateValue: string) {
  const [year, month, day] = dateValue.slice(0, 10).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function cents(value: number | string) {
  return Math.round(Number(value) * 100);
}

@Injectable()
export class SettlementService {
  constructor(
    @InjectRepository(Settlement) private readonly settlementRepository: Repository<Settlement>,
    @InjectRepository(Vendor) private readonly vendorRepository: Repository<Vendor>,
    private readonly dataSource: DataSource,
  ) {}

  async syncMaturedSettlements(userId: number) {
    const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } });
    if (!vendor) throw new NotFoundException('Vendor profile is missing');

    const dailySales = await this.dataSource.getRepository(Transaction)
      .createQueryBuilder('transaction')
      .select('DATE(transaction.created_at)', 'sales_date')
      .addSelect('SUM(transaction.amount)', 'amount')
      .addSelect('COUNT(transaction.transaction_id)', 'transaction_count')
      .innerJoin('transaction.shift', 'shift')
      .innerJoin('shift.vendor', 'vendor')
      .where('vendor.vendor_id = :vendorId', { vendorId: vendor.vendor_id })
      .andWhere('transaction.payment = :payment', { payment: 'QR' })
      .andWhere('DATE(transaction.created_at) < CURDATE()')
      .groupBy('DATE(transaction.created_at)')
      .getRawMany<DailyQrSales>();

    if (dailySales.length === 0) return { created: 0 };

    const existing = await this.settlementRepository.find({
      where: { vendor: { vendor_id: vendor.vendor_id } },
    });
    const knownDates = new Set(existing.map((settlement) => settlement.settlement_date));
    const newSettlements = dailySales
      .map((row) => ({ row, settlementDate: nextDate(String(row.sales_date)) }))
      .filter(({ settlementDate }) => !knownDates.has(settlementDate))
      .map(({ row, settlementDate }) => this.settlementRepository.create({
        vendor,
        settlement_date: settlementDate,
        amount: cents(row.amount) / 100,
        transaction_count: Number(row.transaction_count),
        status: 'PENDING',
        bank_reference: null,
      }));

    if (newSettlements.length > 0) await this.settlementRepository.save(newSettlements);
    return { created: newSettlements.length };
  }

  async getSettlements(userId: number) {
    const vendor = await this.vendorRepository.findOne({ where: { user: { user_id: userId } } });
    if (!vendor) throw new NotFoundException('Vendor profile is missing');

    const settlements = await this.settlementRepository.find({
      where: { vendor: { vendor_id: vendor.vendor_id } },
      order: { settlement_date: 'DESC', settlement_id: 'DESC' },
    });
    const totals = { total: 0, pending: 0, processing: 0, completed: 0 };
    const records = settlements.map((settlement) => {
      const amountCents = cents(settlement.amount);
      totals.total += amountCents;
      if (settlement.status === 'PENDING') totals.pending += amountCents;
      if (settlement.status === 'PROCESSING') totals.processing += amountCents;
      if (settlement.status === 'COMPLETED') totals.completed += amountCents;
      return {
        settlement_id: settlement.settlement_id,
        settlement_date: settlement.settlement_date,
        vendor_name: vendor.vendor_name,
        amount: amountCents / 100,
        transaction_count: settlement.transaction_count,
        status: settlement.status,
        bank_reference: settlement.bank_reference,
      };
    });

    return {
      summary: Object.fromEntries(Object.entries(totals).map(([key, value]) => [key, value / 100])),
      settlements: records,
    };
  }
}
