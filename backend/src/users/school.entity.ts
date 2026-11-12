import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Student } from './student.entity';

@Entity('schools')
export class School {
  @PrimaryGeneratedColumn()
  school_id: number;

  @OneToOne(() => Student, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'student_id' })
  student: Student;

  @Column({ nullable: true })
  school_name: string;

  @Column({ type: 'text', nullable: true })
  school_address: string;
}
