import { IsString, IsUUID, IsOptional, IsIn } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateBookingDto {
  @ApiProperty()
  @IsUUID()
  eventId: string;

  @ApiProperty({ enum: ['stripe', 'subscription'] })
  @IsString()
  @IsIn(['stripe', 'subscription'])
  paymentMethod: 'stripe' | 'subscription';

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  subscriptionId?: string;
}