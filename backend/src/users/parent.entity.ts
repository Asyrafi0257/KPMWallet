import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Student } from './student.entity';

@Entity('parents')
export class Parent {
  @PrimaryGeneratedColumn()
  parent_id: number;

  @OneToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: Student;

  @Column({ nullable: true })
  mother_full_name: string;

  @Column({ nullable: true })
  mother_identification_number: string;

  @Column({ nullable: true })
  mother_phone_number: string;

  @Column({ nullable: true })
  mother_email: string;

  @Column({ nullable: true })
  mother_occupation: string;

  @Column({ nullable: true })
  father_full_name: string;

  @Column({ nullable: true })
  father_identification_number: string;

  @Column({ nullable: true })
  father_phone_number: string;

  @Column({ nullable: true })
  father_email: string;

  @Column({ nullable: true })
  father_occupation: string;

  @Column({ nullable: true })
  guardian_full_name: string;

  @Column({ nullable: true })
  guardian_relationship: string;

  @Column({ nullable: true })
  guardian_phone_number: string;

  @Column({ nullable: true })
  guardian_email: string;
}
