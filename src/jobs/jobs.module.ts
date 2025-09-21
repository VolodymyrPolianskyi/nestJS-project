import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JobsService } from './jobs.service';
import { EventExpansionProcessor } from './processors/event-expansion.processor';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';
import { TrainingEvent } from '../entities/training-event.entity';
import { Venue } from '../entities/venue.entity';

@Module({
  imports: [
    BullModule.registerQueue({
      name: 'event-expansion',
    }),
    BullModule.registerQueue({
      name: 'email-notifications',
    }),
    TypeOrmModule.forFeature([RecurrenceRule, TrainingEvent, Venue]),
  ],
  providers: [JobsService, EventExpansionProcessor],
  exports: [JobsService],
})
export class JobsModule {}