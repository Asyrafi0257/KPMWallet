import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToOne,
} from 'typeorm';
import { Student } from './student.entity';
import { Vendor } from './vendor.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  user_id: number;

  @Column({unique:true})
  nric: string

  @Column({ unique: true })
  email: string;

  @Column()
  role: string;

  @Column()
  password: string;

  @Column({ type: 'json', nullable: true })
  notification_preferences: Record<string, boolean> | null;

  @OneToOne(() => Student, (student) => student.user)
  student: Student;

  @OneToOne(() => Vendor, (vendor) => vendor.user)
  vendor: Vendor;

  @CreateDateColumn()
  created_at: Date;
}
