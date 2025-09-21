import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { TrainingEvent } from '../entities/training-event.entity';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';
import { Venue } from '../entities/venue.entity';
import { User } from '../entities/user.entity';
import { Booking } from '../entities/booking.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TrainingEvent,
      RecurrenceRule,
      Venue,
      User,
      Booking,
    ]),
  ],
  providers: [EventsService],
  controllers: [EventsController],
  exports: [EventsService],
})
export class EventsModule {}