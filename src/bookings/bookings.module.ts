import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { Booking } from '../entities/booking.entity';
import { TrainingEvent } from '../entities/training-event.entity';
import { User } from '../entities/user.entity';
import { Payment } from '../entities/payment.entity';
import { SubscriptionPackage } from '../entities/subscription-package.entity';
import { PaymentsModule } from '../payments/payments.module';
import { RealtimeModule } from '../realtime/realtime.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Booking,
      TrainingEvent,
      User,
      Payment,
      SubscriptionPackage,
    ]),
    PaymentsModule,
    RealtimeModule,
  ],
  providers: [BookingsService],
  controllers: [BookingsController],
  exports: [BookingsService],
})
export class BookingsModule {}