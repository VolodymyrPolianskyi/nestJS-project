import { IsString, IsNumber, IsEnum, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { VenueType } from '../../common/enums/venue-type.enum';

export class CreateVenueDto {
  @ApiProperty()
  @IsString()
  name: string;

  @ApiProperty({ enum: VenueType })
  @IsEnum(VenueType)
  type: VenueType;

  @ApiProperty()
  @IsNumber()
  capacity: number;

  @ApiProperty({ required: false })
  @IsOptional()
  locationMetadata?: Record<string, any>;
}