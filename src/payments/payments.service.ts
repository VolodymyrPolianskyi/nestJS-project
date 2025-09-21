import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import Stripe from 'stripe';
import { Payment } from '../entities/payment.entity';
import { User } from '../entities/user.entity';
import { SubscriptionPackage } from '../entities/subscription-package.entity';
import { PaymentStatus } from '../common/enums/payment-status.enum';
import { SubscriptionType } from '../common/enums/subscription-type.enum';

@Injectable()
export class PaymentsService {
  private stripe: Stripe;

  constructor(
    @InjectRepository(Payment)
    private paymentRepository: Repository<Payment>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @InjectRepository(SubscriptionPackage)
    private subscriptionRepository: Repository<SubscriptionPackage>,
    private dataSource: DataSource,
  ) {
    this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
      apiVersion: '2023-08-16',
    });
  }

  async createPaymentIntent(data: {
    amount: number;
    currency: string;
    metadata?: Record<string, string>;
  }) {
    try {
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: data.amount, // Amount in grosze for PLN
        currency: data.currency.toLowerCase(),
        metadata: data.metadata || {},
        automatic_payment_methods: {
          enabled: true,
        },
      });

      return paymentIntent;
    } catch (error) {
      throw new BadRequestException('Failed to create payment intent');
    }
  }

  async refundPayment(paymentIntentId: string) {
    try {
      const refund = await this.stripe.refunds.create({
        payment_intent: paymentIntentId,
      });

      return refund;
    } catch (error) {
      console.error('Stripe refund error:', error);
      throw new BadRequestException('Failed to process refund');
    }
  }

  async purchaseSubscription(userId: string, subscriptionType: SubscriptionType) {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (!user) {
      throw new BadRequestException('User not found');
    }

    // Define subscription prices (in grosze)
    const prices = {
      [SubscriptionType.PACKAGE_4]: 20000, // 200 PLN
      [SubscriptionType.PACKAGE_8]: 35000, // 350 PLN
    };

    const amount = prices[subscriptionType];
    const sessions = subscriptionType === SubscriptionType.PACKAGE_4 ? 4 : 8;

    const paymentIntent = await this.createPaymentIntent({
      amount,
      currency: 'pln',
      metadata: {
        type: 'subscription',
        subscriptionType,
        userId,
        sessions: sessions.toString(),
      },
    });

    // Create payment record
    const payment = this.paymentRepository.create({
      stripePaymentIntentId: paymentIntent.id,
      userId,
      amountPLN: amount,
      currency: 'PLN',
      status: PaymentStatus.PENDING,
      metadata: {
        type: 'subscription',
        subscriptionType,
        sessions,
      },
    });

    await this.paymentRepository.save(payment);

    return {
      paymentId: payment.id,
      clientSecret: paymentIntent.client_secret,
    };
  }

  async handleWebhook(signature: string, payload: Buffer) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    
    if (!webhookSecret) {
      throw new BadRequestException('Webhook secret not configured');
    }
    
    let event: Stripe.Event;

    try {
      event = this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err.message);
      throw new BadRequestException('Invalid webhook signature');
    }

    switch (event.type) {
      case 'payment_intent.succeeded':
        await this.handlePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
        break;
      case 'payment_intent.payment_failed':
        await this.handlePaymentFailed(event.data.object as Stripe.PaymentIntent);
        break;
      default:
        console.log(`Unhandled event type ${event.type}`);
    }

    return { received: true };
  }

  private async handlePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
    return await this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(Payment, {
        where: { stripePaymentIntentId: paymentIntent.id },
      });

      if (!payment) {
        console.error('Payment not found for payment intent:', paymentIntent.id);
        return;
      }

      // Update payment status
      payment.status = PaymentStatus.SUCCEEDED;
      await manager.save(payment);

      // Handle based on payment type
      const metadata = paymentIntent.metadata;
      
      if (metadata.type === 'subscription') {
        // Create subscription package
        const subscriptionType = metadata.subscriptionType as SubscriptionType;
        const sessions = parseInt(metadata.sessions);

        const subscription = manager.create(SubscriptionPackage, {
          userId: payment.userId,
          type: subscriptionType,
          remainingSessions: sessions,
          purchasedAt: new Date(),
          paymentId: payment.id,
          // Set expiry to 6 months from purchase (optional)
          expiresAt: new Date(Date.now() + 6 * 30 * 24 * 60 * 60 * 1000),
        });

        await manager.save(subscription);
      }
      
      // For single bookings, the booking was already created in the booking service
      // and will be confirmed via the booking service's confirmBookingPayment method
    });
  }

  private async handlePaymentFailed(paymentIntent: Stripe.PaymentIntent) {
    const payment = await this.paymentRepository.findOne({
      where: { stripePaymentIntentId: paymentIntent.id },
    });

    if (payment) {
      payment.status = PaymentStatus.FAILED;
      await this.paymentRepository.save(payment);
    }
  }

  async getUserSubscriptions(userId: string) {
    const subscriptions = await this.subscriptionRepository.find({
      where: { userId },
      relations: ['payment'],
      order: { purchasedAt: 'DESC' },
    });

    return subscriptions.map(sub => ({
      id: sub.id,
      type: sub.type,
      remainingSessions: sub.remainingSessions,
      purchasedAt: sub.purchasedAt,
      expiresAt: sub.expiresAt,
      isExpired: sub.expiresAt ? sub.expiresAt < new Date() : false,
      payment: {
        amount: sub.payment?.amountPLN,
        status: sub.payment?.status,
      },
    }));
  }
}