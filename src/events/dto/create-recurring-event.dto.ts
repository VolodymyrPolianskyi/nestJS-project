import { IsString, IsUUID, IsOptional, IsNumber, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateRecurringEventDto {
  @ApiProperty()
  @IsString()
  title: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty()
  @IsUUID()
  venueId: string;

  @ApiProperty({ description: 'RFC5545 RRule string' })
  @IsString()
  rruleString: string;

  @ApiProperty({ description: 'Start time in HH:MM format' })
  @IsString()
  startTime: string;

  @ApiProperty()
  @IsNumber()
  durationMinutes: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  endDate?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  capacity?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  pricePLN?: number;
}