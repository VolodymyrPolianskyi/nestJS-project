import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Venue } from './venue.entity';
import { RecurrenceRule } from './recurrence-rule.entity';
import { User } from './user.entity';
import { Booking } from './booking.entity';

@Entity('training_events')
@Index(['startAt'])
export class TrainingEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  title: string;

  @Column({ nullable: true })
  description?: string;

  @Column('uuid')
  venueId: string;

  @ManyToOne(() => Venue, venue => venue.events)
  @JoinColumn({ name: 'venueId' })
  venue: Venue;

  @Column({ type: 'timestamp with time zone' })
  startAt: Date;

  @Column({ type: 'timestamp with time zone' })
  endAt: Date;

  @Column({ nullable: true })
  capacity?: number; // if null, use venue.capacity

  @Column('uuid')
  trainerId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'trainerId' })
  trainer: User;

  @Column({ nullable: true })
  pricePLN?: number; // in grosze, overrides default

  @Column({ nullable: true })
  recurringRuleId?: string;

  @ManyToOne(() => RecurrenceRule, rule => rule.events)
  @JoinColumn({ name: 'recurringRuleId' })
  recurrenceRule?: RecurrenceRule;

  @Column({ default: false })
  isCancelled: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;

  @OneToMany(() => Booking, booking => booking.trainingEvent)
  bookings: Booking[];
}