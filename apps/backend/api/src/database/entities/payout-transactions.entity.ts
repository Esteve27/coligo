import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum PayoutProvider {
  STRIPE_CONNECT = 'stripe_connect',
  MANUAL = 'manual',
}

export enum PayoutStatus {
  PAYABLE = 'payable',
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

@Entity('payout_transactions')
export class PayoutTransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @Column()
  travelerId!: string;

  @Column()
  senderId!: string;

  @Column()
  parcelId!: string;

  @Column()
  tripId!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountUsd!: number;

  @Column({ default: 'USD' })
  currency!: string;

  @Column({
    type: 'enum',
    enum: PayoutProvider,
    default: PayoutProvider.STRIPE_CONNECT,
  })
  provider!: PayoutProvider;

  @Column({ nullable: true })
  providerTransferId?: string;

  @Column({
    type: 'enum',
    enum: PayoutStatus,
    default: PayoutStatus.PAYABLE,
  })
  status!: PayoutStatus;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}