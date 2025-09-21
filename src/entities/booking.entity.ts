import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Unique,
} from 'typeorm';
import { User } from './user.entity';
import { TrainingEvent } from './training-event.entity';
import { Payment } from './payment.entity';
import { BookingStatus } from '../common/enums/booking-status.enum';

@Entity('bookings')
@Unique(['userId', 'trainingEventId'])
export class Booking {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, user => user.bookings)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column('uuid')
  trainingEventId: string;

  @ManyToOne(() => TrainingEvent, event => event.bookings)
  @JoinColumn({ name: 'trainingEventId' })
  trainingEvent: TrainingEvent;

  @Column({
    type: 'enum',
    enum: BookingStatus,
    default: BookingStatus.CONFIRMED,
  })
  status: BookingStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @Column({ nullable: true })
  paymentId?: string;

  @ManyToOne(() => Payment)
  @JoinColumn({ name: 'paymentId' })
  payment?: Payment;

  @Column({ nullable: true })
  seatNumber?: number;
}