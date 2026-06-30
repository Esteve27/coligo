import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum PaymentProvider {
  STRIPE = 'stripe',
  MANUAL = 'manual',
}

export enum PaymentStatus {
  PENDING = 'pending',
  REQUIRES_ACTION = 'requires_action',
  PAID = 'paid',
  RELEASED = 'released',
  REFUNDED = 'refunded',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

@Entity('payment_transactions')
export class PaymentTransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @Column()
  payerId!: string;

  @Column()
  travelerId!: string;

  @Column()
  parcelId!: string;

  @Column()
  tripId!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  platformFixedFeeUsd!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  weightFeeUsd!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  platformCommissionUsd!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountUsd!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  platformFeeUsd!: number;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  travelerPayoutUsd!: number;

  @Column({ default: 'USD' })
  currency!: string;

  @Column({
    type: 'enum',
    enum: PaymentProvider,
    default: PaymentProvider.STRIPE,
  })
  provider!: PaymentProvider;

  @Column({ nullable: true })
  providerPaymentIntentId?: string;

  @Column({
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}