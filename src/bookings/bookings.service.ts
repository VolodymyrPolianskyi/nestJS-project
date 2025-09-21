import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { differenceInHours } from 'date-fns';
import { Booking } from '../entities/booking.entity';
import { TrainingEvent } from '../entities/training-event.entity';
import { User } from '../entities/user.entity';
import { Payment } from '../entities/payment.entity';
import { SubscriptionPackage } from '../entities/subscription-package.entity';
import { BookingStatus } from '../common/enums/booking-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { SubscriptionType } from '../common/enums/subscription-type.enum';
import { PaymentsService } from '../payments/payments.service';
import { RealtimeService } from '../realtime/realtime.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(TrainingEvent)
    private eventRepository: Repository<TrainingEvent>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    @InjectRepository(SubscriptionPackage)
    private subscriptionRepository: Repository<SubscriptionPackage>,
    private dataSource: DataSource,
    private paymentsService: PaymentsService,
    private realtimeService: RealtimeService,
  ) {}

  async createBooking(createBookingDto: CreateBookingDto, userId: string) {
    const { eventId, paymentMethod, subscriptionId } = createBookingDto;

    return await this.dataSource.transaction(async (manager) => {
      // Lock the training event row to prevent race conditions
      const event = await manager
        .createQueryBuilder(TrainingEvent, 'event')
        .leftJoinAndSelect('event.venue', 'venue')
        .where('event.id = :eventId', { eventId })
        .setLock('pessimistic_write')
        .getOne();

      if (!event) {
        throw new NotFoundException('Training event not found');
      }

      if (event.isCancelled) {
        throw new BadRequestException('Training event is cancelled');
      }

      // Check if event is in the past
      if (event.startAt < new Date()) {
        throw new BadRequestException('Cannot book past events');
      }

      // Check if user already has a booking for this event
      const existingBooking = await manager.findOne(Booking, {
        where: { userId, trainingEventId: eventId },
      });

      if (existingBooking) {
        throw new ConflictException('You already have a booking for this event');
      }

      // Count current bookings to check capacity
      const currentBookings = await manager.count(Booking, {
        where: { 
          trainingEventId: eventId,
          status: BookingStatus.CONFIRMED,
        },
      });

      const capacity = event.capacity || event.venue.capacity;
      if (currentBookings >= capacity) {
        throw new ConflictException('Training event is fully booked');
      }

      let booking: Booking;
      let payment: Payment | undefined;

      if (paymentMethod === 'stripe') {
        // Create payment intent for single booking
        const amount = event.pricePLN || 5000; // Default price if not set
        
        const paymentIntent = await this.paymentsService.createPaymentIntent({
          amount,
          currency: 'pln',
          metadata: {
            type: 'single',
            eventId,
            userId,
          },
        });

        // Create payment record
        payment = manager.create(Payment, {
          stripePaymentIntentId: paymentIntent.id,
          userId,
          amountPLN: amount,
          currency: 'PLN',
          status: PaymentStatus.PENDING,
          metadata: {
            type: 'single',
            eventId,
            userId,
          },
        });

        await manager.save(payment);

        // Create booking (will be confirmed via webhook)
        booking = manager.create(Booking, {
          userId,
          trainingEventId: eventId,
          status: BookingStatus.CONFIRMED, // Will be managed via webhook
          paymentId: payment.id,
        });

        await manager.save(booking);

        return {
          bookingId: booking.id,
          clientSecret: paymentIntent.client_secret,
          requiresPayment: true,
        };

      } else if (paymentMethod === 'subscription') {
        if (!subscriptionId) {
          throw new BadRequestException('Subscription ID required for subscription payment');
        }

        // Find and validate subscription
        const subscription = await manager.findOne(SubscriptionPackage, {
          where: { id: subscriptionId, userId },
        });

        if (!subscription) {
          throw new NotFoundException('Subscription package not found');
        }

        if (subscription.remainingSessions <= 0) {
          throw new BadRequestException('No remaining sessions in subscription');
        }

        // Check expiry if set
        if (subscription.expiresAt && subscription.expiresAt < new Date()) {
          throw new BadRequestException('Subscription package has expired');
        }

        // Decrement remaining sessions
        subscription.remainingSessions -= 1;
        await manager.save(subscription);

        // Create booking
        booking = manager.create(Booking, {
          userId,
          trainingEventId: eventId,
          status: BookingStatus.CONFIRMED,
        });

        await manager.save(booking);

        return {
          bookingId: booking.id,
          requiresPayment: false,
          message: 'Booking confirmed using subscription',
        };

      } else {
        throw new BadRequestException('Invalid payment method');
      }
    });
  }

  async cancelBooking(bookingId: string, userId: string) {
    return await this.dataSource.transaction(async (manager) => {
      const booking = await manager.findOne(Booking, {
        where: { id: bookingId, userId },
        relations: ['trainingEvent', 'payment'],
      });

      if (!booking) {
        throw new NotFoundException('Booking not found');
      }

      if (booking.status !== BookingStatus.CONFIRMED) {
        throw new BadRequestException('Booking cannot be cancelled');
      }

      const hoursUntilEvent = differenceInHours(
        booking.trainingEvent.startAt,
        new Date(),
      );

      if (hoursUntilEvent < 24) {
        throw new BadRequestException(
          'Cannot cancel booking less than 24 hours before the event',
        );
      }

      // Update booking status
      booking.status = BookingStatus.CANCELLED;
      await manager.save(booking);

      // Handle refund/subscription return
      if (booking.payment) {
        // Process Stripe refund
        try {
          if (booking.payment.stripePaymentIntentId) {
            await this.paymentsService.refundPayment(booking.payment.stripePaymentIntentId);
            booking.status = BookingStatus.REFUNDED;
            await manager.save(booking);
          } else {
            console.error('Payment exists but no Stripe payment intent ID found');
            booking.status = BookingStatus.CANCELLED;
            await manager.save(booking);
          }
        } catch (error) {
          // Log error but don't fail the cancellation
          console.error('Refund failed:', error);
        }
      } else {
        // Return session to subscription
        const subscription = await manager
          .createQueryBuilder(SubscriptionPackage, 'sub')
          .where('sub.userId = :userId', { userId })
          .andWhere('sub.remainingSessions >= 0')
          .orderBy('sub.purchasedAt', 'DESC')
          .getOne();

        if (subscription) {
          subscription.remainingSessions += 1;
          await manager.save(subscription);
        }
      }

      // Emit real-time update
      await this.emitEventUpdate(booking.trainingEventId);

      return {
        message: hoursUntilEvent >= 24 ? 
          'Booking cancelled successfully with refund' : 
          'Booking cancelled successfully',
      };
    });
  }

  async getUserBookings(userId: string) {
    const bookings = await this.bookingRepository.find({
      where: { userId },
      relations: ['trainingEvent', 'trainingEvent.venue', 'payment'],
      order: { createdAt: 'DESC' },
    });

    return bookings.map(booking => ({
      id: booking.id,
      status: booking.status,
      createdAt: booking.createdAt,
      event: {
        id: booking.trainingEvent.id,
        title: booking.trainingEvent.title,
        startAt: booking.trainingEvent.startAt,
        endAt: booking.trainingEvent.endAt,
        venueName: booking.trainingEvent.venue.name,
        venueType: booking.trainingEvent.venue.type,
      },
      payment: booking.payment ? {
        id: booking.payment.id,
        amount: booking.payment.amountPLN,
        status: booking.payment.status,
      } : null,
      canCancel: this.canCancelBooking(booking),
    }));
  }

  private canCancelBooking(booking: Booking): boolean {
    if (booking.status !== BookingStatus.CONFIRMED) {
      return false;
    }

    const hoursUntilEvent = differenceInHours(
      booking.trainingEvent.startAt,
      new Date(),
    );

    return hoursUntilEvent >= 24;
  }

  async confirmBookingPayment(paymentIntentId: string) {
    return await this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { stripePaymentIntentId: paymentIntentId },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      // Update payment status
      payment.status = PaymentStatus.SUCCEEDED;
      await manager.save(payment);

      // Find and confirm booking
      const booking = await manager.findOne(Booking, {
        where: { paymentId: payment.id },
        relations: ['trainingEvent'],
      });

      if (booking) {
        booking.status = BookingStatus.CONFIRMED;
        await manager.save(booking);

        // Emit real-time update
        await this.emitEventUpdate(booking.trainingEventId);

        return booking;
      }
    });
  }

  private async emitEventUpdate(eventId: string) {
    const event = await this.eventRepository.findOne({
      where: { id: eventId },
      relations: ['venue', 'bookings'],
    });

    if (event) {
      const bookedCount = event.bookings.filter(
        b => b.status === BookingStatus.CONFIRMED
      ).length;
      const capacity = event.capacity || event.venue.capacity;
      const availableSpots = Math.max(0, capacity - bookedCount);

      this.realtimeService.emitEventUpdate(eventId, {
        eventId,
        bookedCount,
        availableSpots,
        isCancelled: event.isCancelled,
      });
    }
  }
}
