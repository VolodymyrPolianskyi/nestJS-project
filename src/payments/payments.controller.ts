import {
  Controller,
  Post,
  Get,
  Body,
  Headers,
  RawBody,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SubscriptionType } from '../common/enums/subscription-type.enum';
import { IsEnum } from 'class-validator';

class PurchaseSubscriptionDto {
  @IsEnum(SubscriptionType)
  subscriptionType: SubscriptionType;
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('webhooks/stripe')
  @ApiOperation({ summary: 'Stripe webhook endpoint' })
  async handleStripeWebhook(
    @Headers('stripe-signature') signature: string,
    @RawBody() payload: Buffer,
  ) {
    return this.paymentsService.handleWebhook(signature, payload);
  }

  @Post('subscriptions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Purchase subscription package' })
  async purchaseSubscription(
    @Body() dto: PurchaseSubscriptionDto,
    @Request() req,
  ) {
    return this.paymentsService.purchaseSubscription(req.user.sub, dto.subscriptionType);
  }

  @Get('subscriptions')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get user subscriptions' })
  async getUserSubscriptions(@Request() req) {
    return this.paymentsService.getUserSubscriptions(req.user.sub);
  }
}