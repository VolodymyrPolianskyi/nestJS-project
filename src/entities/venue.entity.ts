import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  OneToMany,
} from 'typeorm';
import { VenueType } from '../common/enums/venue-type.enum';
import { TrainingEvent } from './training-event.entity';

@Entity('venues')
export class Venue {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column({
    type: 'enum',
    enum: VenueType,
  })
  type: VenueType;

  @Column()
  capacity: number;

  @Column({ type: 'jsonb', nullable: true })
  locationMetadata?: Record<string, any>;

  @CreateDateColumn()
  createdAt: Date;

  @OneToMany(() => TrainingEvent, event => event.venue)
  events: TrainingEvent[];
}