import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { Cron, CronExpression } from '@nestjs/schedule';

@Injectable()
export class JobsService {
  constructor(
    @InjectQueue('event-expansion') private eventExpansionQueue: Queue,
    @InjectQueue('email-notifications') private emailQueue: Queue,
  ) {}

  async scheduleEventExpansion() {
    await this.eventExpansionQueue.add('expand-recurring-events', {}, {
      repeat: { cron: '0 0 * * 0' }, // Weekly on Sundays
    });
  }

  async sendBookingConfirmationEmail(userId: string, bookingData: any) {
    await this.emailQueue.add('booking-confirmation', {
      userId,
      bookingData,
    });
  }

  async sendEventReminders() {
    await this.emailQueue.add('event-reminders', {});
  }

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async handleDailyTasks() {
    // Send reminders for events happening tomorrow
    await this.sendEventReminders();
  }
}
