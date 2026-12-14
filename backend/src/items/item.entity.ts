import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Vendor } from '../users/vendor.entity';

const decimalNumberTransformer = {
  to: (value: number) => value,
  from: (value: string | number) => Number(value),
};

@Entity('items')
export class Item {
  @PrimaryGeneratedColumn()
  item_id: number;

  @ManyToOne(() => Vendor, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'vendor_id' })
  vendor: Vendor | null;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'varchar', length: 160, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 100, default: '' })
  category: string;

  @Column({ type: 'varchar', length: 100, default: '' })
  sub_category: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: decimalNumberTransformer })
  price: number;

  @Column({ type: 'int', unsigned: true, default: 0 })
  stock: number;

  @Column({ default: true })
  is_active: boolean;

  @Column({ default: false })
  is_deleted: boolean;

  @Column({ type: 'boolean', default: false })
  is_aid_eligible: boolean;
}
