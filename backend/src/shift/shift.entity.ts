import {
    Entity,
    PrimaryGeneratedColumn,
    Column,
    ManyToOne,
    JoinColumn,
} from 'typeorm';

import { Vendor } from '../users/vendor.entity';

@Entity('shift')
export class Shift {
    @PrimaryGeneratedColumn()
    shift_id: number;

    @ManyToOne(() => Vendor)
    @JoinColumn({ 
        name: 'vendor_id',
        referencedColumnName: 'vendor_id'
     })
    vendor: Vendor;

    @Column({ type: 'date' })
    date: Date;

    @Column({ type: 'time', nullable: true })
    start_shift: string | null;

    @Column({ type: 'time', nullable: true })
    end_shift: string | null;

    @Column({ type: 'decimal', precision: 10, scale: 2 })
    starting_cash: number;

    @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
    closing_cash: number | null;

    @Column({ type: 'datetime', nullable: true })
    closed_at: Date | null;

    @Column({
        type: 'enum',
        enum: ['OPEN', 'CLOSED'],
        default: 'OPEN',
    })
    shift_status: 'OPEN' | 'CLOSED';
}
