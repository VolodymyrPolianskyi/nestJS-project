import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Booking } from '../entities/booking.entity';
import { Payment } from '../entities/payment.entity';
import { User } from '../entities/user.entity';
import { BookingStatus } from '../common/enums/booking-status.enum';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { startOfMonth, endOfMonth, format } from 'date-fns';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async getDashboardStats() {
    const now = new Date();
    const monthStart = startOfMonth(now);
    const monthEnd = endOfMonth(now);

    const [
      totalUsers,
      totalBookingsThisMonth,
      totalRevenueThisMonth,
      upcomingBookings,
    ] = await Promise.all([
      this.userRepository.count(),
      this.bookingRepository.count({
        where: {
          createdAt: { $gte: monthStart, $lte: monthEnd } as any,
          status: BookingStatus.CONFIRMED,
        },
      }),
      this.paymentRepository
        .createQueryBuilder('payment')
        .select('SUM(payment.amountPLN)', 'total')
        .where('payment.createdAt >= :start', { start: monthStart })
        .where('payment.createdAt <= :end', { end: monthEnd })
        .andWhere('payment.status = :status', { status: PaymentStatus.SUCCEEDED })
        .getRawOne(),
      this.bookingRepository
        .createQueryBuilder('booking')
        .leftJoinAndSelect('booking.trainingEvent', 'event')
        .where('event.startAt > :now', { now })
        .andWhere('booking.status = :status', { status: BookingStatus.CONFIRMED })
        .orderBy('event.startAt', 'ASC')
        .take(10)
        .getMany(),
    ]);

    return {
      totalUsers,
      totalBookingsThisMonth,
      totalRevenueThisMonth: totalRevenueThisMonth?.total || 0,
      upcomingBookings: upcomingBookings.length,
      period: format(now, 'MMMM yyyy'),
    };
  }

  async getAllBookings(page = 1, limit = 50) {
    const [bookings, total] = await this.bookingRepository.findAndCount({
      relations: ['user', 'trainingEvent', 'trainingEvent.venue', 'payment'],
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      bookings: bookings.map(booking => ({
        id: booking.id,
        status: booking.status,
        createdAt: booking.createdAt,
        user: {
          id: booking.user.id,
          name: booking.user.name,
          email: booking.user.email,
        },
        event: {
          id: booking.trainingEvent.id,
          title: booking.trainingEvent.title,
          startAt: booking.trainingEvent.startAt,
          venueName: booking.trainingEvent.venue.name,
        },
        payment: booking.payment ? {
          amount: booking.payment.amountPLN,
          status: booking.payment.status,
        } : null,
      })),
      pagination: {
        current: page,
        total: Math.ceil(total / limit),
        count: total,
      },
    };
  }

  async exportBookingsCSV() {
    const bookings = await this.bookingRepository.find({
      relations: ['user', 'trainingEvent', 'trainingEvent.venue', 'payment'],
      order: { createdAt: 'DESC' },
    });

    const csvData = bookings.map(booking => ({
      bookingId: booking.id,
      userName: booking.user.name,
      userEmail: booking.user.email,
      eventTitle: booking.trainingEvent.title,
      eventStart: booking.trainingEvent.startAt.toISOString(),
      venueName: booking.trainingEvent.venue.name,
      venueType: booking.trainingEvent.venue.type,
      bookingStatus: booking.status,
      paymentAmount: booking.payment?.amountPLN || 0,
      paymentStatus: booking.payment?.status || 'N/A',
      createdAt: booking.createdAt.toISOString(),
    }));

    return csvData;
  }
}