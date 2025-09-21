import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { TrainingEvent } from './training-event.entity';
import { Venue } from './venue.entity';
import { User } from './user.entity';

@Entity('recurrence_rules')
export class RecurrenceRule {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  rruleString: string; // RFC5545 compatible rrule

  @Column({ type: 'time' })
  startTime: string;

  @Column({ nullable: true })
  endDate?: Date;

  @Column({ nullable: true })
  title?: string;

  @Column({ nullable: true })
  description?: string;

  @Column({ nullable: true })
  durationMinutes?: number;

  @Column({ nullable: true })
  capacity?: number;

  @Column({ nullable: true })
  pricePLN?: number; // in grosze

  @Column('uuid')
  venueId: string;

  @ManyToOne(() => Venue)
  @JoinColumn({ name: 'venueId' })
  venue: Venue;

  @Column('uuid')
  createdBy: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdBy' })
  creator: User;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => TrainingEvent, event => event.recurrenceRule)
  events: TrainingEvent[];
}