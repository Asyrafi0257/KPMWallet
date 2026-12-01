import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Vendor } from '../users/vendor.entity';

const decimalNumberTransformer = {
  to: (value: number) => value,
  from: (value: string | number) => Number(value),
};

@Entity('settlements')
@Index('UQ_settlement_vendor_date', ['vendor', 'settlement_date'], { unique: true })
export class Settlement {
  @PrimaryGeneratedColumn()
  settlement_id: number;

  @ManyToOne(() => Vendor, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendor_id', referencedColumnName: 'vendor_id' })
  vendor: Vendor;

  @Column({ type: 'date' })
  settlement_date: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: decimalNumberTransformer })
  amount: number;

  @Column({ type: 'int', unsigned: true })
  transaction_count: number;

  @Column({ type: 'enum', enum: ['PENDING', 'PROCESSING', 'COMPLETED'], default: 'PENDING' })
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED';

  @Column({ type: 'varchar', nullable: true })
  bank_reference: string | null;

  @CreateDateColumn()
  created_at: Date;
}
