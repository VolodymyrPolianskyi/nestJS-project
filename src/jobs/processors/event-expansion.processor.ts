import { Process, Processor } from '@nestjs/bull';
import { Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RRule } from 'rrule';
import { addMonths, addMinutes } from 'date-fns';
import { zonedTimeToUtc } from 'date-fns-tz';
import { RecurrenceRule } from '../../entities/recurrence-rule.entity';
import { TrainingEvent } from '../../entities/training-event.entity';
import { Venue } from '../../entities/venue.entity';

@Processor('event-expansion')
export class EventExpansionProcessor {
  constructor(
    @InjectRepository(RecurrenceRule)
    private recurrenceRepository: Repository<RecurrenceRule>,
    @InjectRepository(TrainingEvent)
    private eventRepository: Repository<TrainingEvent>,
    @InjectRepository(Venue)
    private venueRepository: Repository<Venue>,
  ) {}

  @Process('expand-recurring-events')
  async handleEventExpansion(job: Job) {
    console.log('Expanding recurring events...');
    
    const rules = await this.recurrenceRepository.find();
    
    for (const rule of rules) {
      await this.expandRule(rule);
    }
    
    console.log('Event expansion completed');
  }

  private async expandRule(rule: RecurrenceRule) {
    const rrule = RRule.fromString(rule.rruleString);
    const now = new Date();
    const futureLimit = addMonths(now, 3);

    // Find the latest event for this rule
    const latestEvent = await this.eventRepository.findOne({
      where: { recurringRuleId: rule.id },
      order: { startAt: 'DESC' },
    });

    const startFrom = latestEvent ? latestEvent.startAt : now;
    const occurrences = rrule.between(startFrom, futureLimit);

    if (occurrences.length === 0) return;

    // Load venue from the rule
    const venue = await this.venueRepository.findOne({
      where: { id: rule.venueId },
    });

    if (!venue) {
      console.error(`Venue not found for rule ${rule.id}`);
      return;
    }

    const events = occurrences.map(occurrence => {
      const [hours, minutes] = rule.startTime.split(':').map(Number);
      const startAt = new Date(occurrence);
      startAt.setHours(hours, minutes, 0, 0);
      
      const startAtUtc = zonedTimeToUtc(startAt, 'Europe/Warsaw');
      const endAtUtc = addMinutes(startAtUtc, rule.durationMinutes || 60);

      return this.eventRepository.create({
        title: rule.title,
        description: rule.description,
        venueId: venue.id,
        startAt: startAtUtc,
        endAt: endAtUtc,
        capacity: rule.capacity,
        pricePLN: rule.pricePLN,
        recurringRuleId: rule.id,
        trainerId: rule.createdBy, // Use the creator from the rule
        isCancelled: false,
      });
    });

    if (events.length > 0) {
      await this.eventRepository.save(events);
      console.log(`Generated ${events.length} events for rule ${rule.id}`);
    }
  }
}