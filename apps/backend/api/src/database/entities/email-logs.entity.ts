import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum EmailLogStatus {
  PENDING = 'pending',
  SENT = 'sent',
  FAILED = 'failed',
  SKIPPED = 'skipped',
}

export enum EmailLogType {
  SUPPORT_TICKET_CREATED = 'support_ticket_created',
  SUPPORT_TICKET_REPLIED = 'support_ticket_replied',
  SUPPORT_TICKET_STATUS_UPDATED = 'support_ticket_status_updated',

  BOOKING_CREATED = 'booking_created',
  BOOKING_ACCEPTED = 'booking_accepted',
  BOOKING_PAID = 'booking_paid',
  BOOKING_DELIVERED = 'booking_delivered',
  BOOKING_CANCELLED = 'booking_cancelled',

  PAYMENT_CONFIRMED = 'payment_confirmed',
  PAYMENT_REFUNDED = 'payment_refunded',
  PAYMENT_RELEASED = 'payment_released',

  DISPUTE_OPENED = 'dispute_opened',
  DISPUTE_RESOLVED = 'dispute_resolved',

  ACCOUNT_RESTRICTED = 'account_restricted',
  ACCOUNT_SUSPENDED = 'account_suspended',
  ACCOUNT_REACTIVATED = 'account_reactivated',

  SYSTEM = 'system',
}

@Entity('email_logs')
export class EmailLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: EmailLogType,
    default: EmailLogType.SYSTEM,
  })
  type!: EmailLogType;

  @Column({
    type: 'enum',
    enum: EmailLogStatus,
    default: EmailLogStatus.PENDING,
  })
  status!: EmailLogStatus;

  @Column()
  to!: string;

  @Column({ nullable: true })
  toUserId?: string;

  @Column({ nullable: true })
  from?: string;

  @Column()
  subject!: string;

  @Column({ type: 'text' })
  text!: string;

  @Column({ type: 'text', nullable: true })
  html?: string;

  @Column({ nullable: true })
  provider?: string;

  @Column({ nullable: true })
  providerMessageId?: string;

  @Column({ type: 'text', nullable: true })
  error?: string;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @Column({ type: 'timestamp', nullable: true })
  sentAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}