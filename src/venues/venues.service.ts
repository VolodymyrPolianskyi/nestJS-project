import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Venue } from '../entities/venue.entity';
import { CreateVenueDto } from './dto/create-venue.dto';

@Injectable()
export class VenuesService {
  constructor(
    @InjectRepository(Venue)
    private venueRepository: Repository<Venue>,
  ) {}

  async create(createVenueDto: CreateVenueDto) {
    const venue = this.venueRepository.create(createVenueDto);
    return this.venueRepository.save(venue);
  }

  async findAll() {
    return this.venueRepository.find();
  }

  async findById(id: string) {
    const venue = await this.venueRepository.findOne({ where: { id } });
    if (!venue) {
      throw new NotFoundException('Venue not found');
    }
    return venue;
  }

  async update(id: string, updateData: Partial<Venue>) {
    await this.venueRepository.update(id, updateData);
    return this.findById(id);
  }

  async delete(id: string) {
    const result = await this.venueRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException('Venue not found');
    }
  }
}
