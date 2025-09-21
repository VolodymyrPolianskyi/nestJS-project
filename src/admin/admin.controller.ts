import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { EventsService } from '../events/events.service';
import { CreateEventDto } from '../events/dto/create-event.dto';
import { CreateRecurringEventDto } from '../events/dto/create-recurring-event.dto';
import { UpdateEventDto } from '../events/dto/update-event.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { UserRole } from '../common/enums/user-role.enum';

@ApiTags('admin')
@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.OWNER)
@ApiBearerAuth()
export class AdminController {
  constructor(private eventsService: EventsService) {}

  @Post('events')
  @ApiOperation({ summary: 'Create single event (admin only)' })
  async createEvent(@Body() createEventDto: CreateEventDto, @Request() req) {
    return this.eventsService.createEvent(createEventDto, req.user.sub);
  }

  @Post('recurring')
  @ApiOperation({ summary: 'Create recurring event (admin only)' })
  async createRecurringEvent(
    @Body() createRecurringDto: CreateRecurringEventDto,
    @Request() req,
  ) {
    return this.eventsService.createRecurringEvent(createRecurringDto, req.user.sub);
  }

  @Get('events')
  @ApiOperation({ summary: 'Get all events (admin view)' })
  async getEvents(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('venueId') venueId?: string,
  ) {
    return this.eventsService.getEvents(from, to, venueId);
  }

  @Put('events/:id')
  @ApiOperation({ summary: 'Update event (admin only)' })
  async updateEvent(@Param('id') id: string, @Body() updateDto: UpdateEventDto) {
    return this.eventsService.updateEvent(id, updateDto);
  }

  @Delete('events/:id')
  @ApiOperation({ summary: 'Delete/cancel event (admin only)' })
  async deleteEvent(@Param('id') id: string) {
    return this.eventsService.deleteEvent(id);
  }
}