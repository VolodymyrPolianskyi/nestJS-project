import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { RRule, RRuleSet } from 'rrule';
import { zonedTimeToUtc, utcToZonedTime } from 'date-fns-tz';
import { addMinutes, parseISO, addMonths, startOfDay, endOfDay } from 'date-fns';
import { TrainingEvent } from '../entities/training-event.entity';
import { RecurrenceRule } from '../entities/recurrence-rule.entity';
import { Venue } from '../entities/venue.entity';
import { User } from '../entities/user.entity';
import { Booking } from '../entities/booking.entity';
import { CreateEventDto } from './dto/create-event.dto';
import { CreateRecurringEventDto } from './dto/create-recurring-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

const TIMEZONE = 'Europe/Warsaw';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(TrainingEvent)
    private eventRepository: Repository<TrainingEvent>,
    @InjectRepository(RecurrenceRule)
    private recurrenceRepository: Repository<RecurrenceRule>,
    @InjectRepository(Venue)
    private venueRepository: Repository<Venue>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
  ) {}

  async createEvent(createEventDto: CreateEventDto, trainerId: string) {
    const venue = await this.venueRepository.findOne({
      where: { id: createEventDto.venueId },
    });
    if (!venue) {
      throw new NotFoundException('Venue not found');
    }

    // Convert local times to UTC
    const startAt = zonedTimeToUtc(parseISO(createEventDto.startAt), TIMEZONE);
    const endAt = zonedTimeToUtc(parseISO(createEventDto.endAt), TIMEZONE);

    const event = this.eventRepository.create({
      ...createEventDto,
      startAt,
      endAt,
      trainerId,
      capacity: createEventDto.capacity || venue.capacity,
    });

    return await this.eventRepository.save(event);
  }

  async createRecurringEvent(dto: CreateRecurringEventDto, trainerId: string) {
    const venue = await this.venueRepository.findOne({
      where: { id: dto.venueId },
    });
    if (!venue) {
      throw new NotFoundException('Venue not found');
    }

    // Create recurrence rule
    const recurrenceRule = this.recurrenceRepository.create({
      rruleString: dto.rruleString,
      startTime: dto.startTime,
      title: dto.title,
      description: dto.description,
      durationMinutes: dto.durationMinutes,
      capacity: dto.capacity || venue.capacity,
      pricePLN: dto.pricePLN,
      endDate: dto.endDate ? parseISO(dto.endDate) : undefined,
      venueId: dto.venueId, // Now properly stored
      createdBy: trainerId,
    });

    const savedRule = await this.recurrenceRepository.save(recurrenceRule);

    // Generate occurrences for the next 3 months
    await this.generateOccurrencesFromRule(savedRule, trainerId, venue);

    return savedRule;
  }

  private async generateOccurrencesFromRule(
    rule: RecurrenceRule,
    trainerId: string,
    venue: Venue,
  ) {
    const rrule = RRule.fromString(rule.rruleString);
    const now = new Date();
    const threeMonthsLater = addMonths(now, 3);

    // Get occurrences for the next 3 months
    const occurrences = rrule.between(now, threeMonthsLater);

    const events: Partial<TrainingEvent>[] = occurrences.map(occurrence => {
      // Combine occurrence date with start time
      const [hours, minutes] = rule.startTime.split(':').map(Number);
      const startAt = new Date(occurrence);
      startAt.setHours(hours, minutes, 0, 0);
      
      // Convert to UTC
      const startAtUtc = zonedTimeToUtc(startAt, TIMEZONE);
      const endAtUtc = addMinutes(startAtUtc, rule.durationMinutes || 60);

      return {
        title: rule.title,
        description: rule.description,
        venueId: venue.id,
        startAt: startAtUtc,
        endAt: endAtUtc,
        capacity: rule.capacity,
        trainerId,
        pricePLN: rule.pricePLN,
        recurringRuleId: rule.id,
        isCancelled: false,
      };
    });

    if (events.length > 0) {
      await this.eventRepository.save(events);
    }
  }

  async getEvents(from?: string, to?: string, venueId?: string) {
    const query = this.eventRepository
      .createQueryBuilder('event')
      .leftJoinAndSelect('event.venue', 'venue')
      .leftJoinAndSelect('event.bookings', 'bookings')
      .where('event.isCancelled = :cancelled', { cancelled: false });

    if (from) {
      const fromDate = zonedTimeToUtc(parseISO(from), TIMEZONE);
      query.andWhere('event.startAt >= :from', { from: fromDate });
    }

    if (to) {
      const toDate = zonedTimeToUtc(parseISO(to), TIMEZONE);
      query.andWhere('event.startAt <= :to', { to: toDate });
    }

    if (venueId) {
      query.andWhere('event.venueId = :venueId', { venueId });
    }

    query.orderBy('event.startAt', 'ASC');

    const events = await query.getMany();

    return events.map(event => this.formatEventForFrontend(event));
  }

  async getEventById(id: string) {
    const event = await this.eventRepository.findOne({
      where: { id },
      relations: ['venue', 'bookings'],
    });

    if (!event) {
      throw new NotFoundException('Event not found');
    }

    return this.formatEventForFrontend(event);
  }

  async updateEvent(id: string, updateDto: UpdateEventDto) {
    const event = await this.eventRepository.findOne({ where: { id } });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    // Check if event has bookings and prevent certain updates
    const bookingCount = await this.bookingRepository.count({
      where: { trainingEventId: id },
    });

    if (bookingCount > 0 && updateDto.capacity && updateDto.capacity < bookingCount) {
      throw new BadRequestException(
        `Cannot reduce capacity below current bookings (${bookingCount})`,
      );
    }

    // Update fields
    Object.assign(event, updateDto);

    if (updateDto.startAt) {
      event.startAt = zonedTimeToUtc(parseISO(updateDto.startAt), TIMEZONE);
    }
    if (updateDto.endAt) {
      event.endAt = zonedTimeToUtc(parseISO(updateDto.endAt), TIMEZONE);
    }

    return await this.eventRepository.save(event);
  }

  async deleteEvent(id: string) {
    const event = await this.eventRepository.findOne({ where: { id } });
    if (!event) {
      throw new NotFoundException('Event not found');
    }

    // Check if event has bookings
    const bookings = await this.bookingRepository.find({
      where: { trainingEventId: id },
      relations: ['payment'],
    });

    if (bookings.length > 0) {
      // Cancel event instead of deleting if there are bookings
      event.isCancelled = true;
      await this.eventRepository.save(event);
      
      // TODO: Trigger refund process for all bookings
      return { message: 'Event cancelled. Refunds will be processed.' };
    }

    await this.eventRepository.remove(event);
    return { message: 'Event deleted successfully' };
  }

  private formatEventForFrontend(event: TrainingEvent) {
    const bookedCount = event.bookings ? event.bookings.length : 0;
    const capacity = event.capacity || event.venue?.capacity || 0;

    return {
      id: event.id,
      title: event.title,
      start: event.startAt.toISOString(),
      end: event.endAt.toISOString(),
      extendedProps: {
        venueId: event.venueId,
        venueName: event.venue?.name,
        venueType: event.venue?.type,
        capacity,
        bookedCount,
        availableSpots: Math.max(0, capacity - bookedCount),
        pricePLN: event.pricePLN,
        isPersonal: event.venue?.type === 'PERSONAL',
        isRecurring: !!event.recurringRuleId,
        recurrenceRuleId: event.recurringRuleId,
        description: event.description,
        isCancelled: event.isCancelled,
      },
    };
  }
}