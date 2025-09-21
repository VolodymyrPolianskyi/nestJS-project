import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from './user.entity';
import { Payment } from './payment.entity';
import { SubscriptionType } from '../common/enums/subscription-type.enum';

@Entity('subscription_packages')
export class SubscriptionPackage {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column('uuid')
  userId: string;

  @ManyToOne(() => User, user => user.subscriptions)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({
    type: 'enum',
    enum: SubscriptionType,
  })
  type: SubscriptionType;

  @Column()
  remainingSessions: number;

  @Column()
  purchasedAt: Date;

  @Column({ nullable: true })
  expiresAt?: Date;

  @Column({ nullable: true })
  paymentId?: string;

  @ManyToOne(() => Payment)
  @JoinColumn({ name: 'paymentId' })
  payment?: Payment;
}