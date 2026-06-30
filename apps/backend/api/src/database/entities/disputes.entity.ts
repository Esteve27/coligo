import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { BookingEntity } from './bookings.entity';
import { UserEntity } from './users.entity';

export enum DisputeStatus {
  OPEN = 'open',
  UNDER_REVIEW = 'under_review',
  RESOLVED = 'resolved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

export enum DisputeReason {
  PARCEL_NOT_DELIVERED = 'parcel_not_delivered',
  NOT_DELIVERED = 'not_delivered',

  PARCEL_DAMAGED = 'parcel_damaged',
  DAMAGED_PARCEL = 'damaged_parcel',

  WRONG_ITEM = 'wrong_item',
  PAYMENT_ISSUE = 'payment_issue',

  TRAVELER_NO_SHOW = 'traveler_no_show',
  SENDER_NO_SHOW = 'sender_no_show',

  PROHIBITED_ITEM = 'prohibited_item',
  LATE_DELIVERY = 'late_delivery',
  LOST_PARCEL = 'lost_parcel',

  OTHER = 'other',
}

export enum DisputeResolution {
  NONE = 'none',
  REFUND_SENDER = 'refund_sender',
  RELEASE_TRAVELER_PAYMENT = 'release_traveler_payment',
  PARTIAL_REFUND = 'partial_refund',
  CLOSE_NO_ACTION = 'close_no_action',
}

@Entity('disputes')
export class DisputeEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true })
  bookingId!: string;

  @ManyToOne(() => BookingEntity, { nullable: true })
  @JoinColumn({ name: 'bookingId' })
  booking?: BookingEntity;

  @Column({ nullable: true })
  senderId!: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'senderId' })
  sender?: UserEntity;

  @Column({ nullable: true })
  travelerId!: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'travelerId' })
  traveler?: UserEntity;

  @Column({ nullable: true })
  openedById!: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'openedById' })
  openedBy?: UserEntity;

  @Column({
    type: 'enum',
    enum: DisputeReason,
    default: DisputeReason.OTHER,
  })
  reason!: DisputeReason;

  @Column({
    type: 'text',
    nullable: true,
    default: '',
  })
  message!: string;

  @Column({
    type: 'enum',
    enum: DisputeStatus,
    default: DisputeStatus.OPEN,
  })
  status!: DisputeStatus;

  @Column({
    type: 'enum',
    enum: DisputeResolution,
    default: DisputeResolution.NONE,
  })
  resolution!: DisputeResolution;

  @Column({ type: 'text', nullable: true })
  adminNote?: string;

  @Column({ type: 'float', nullable: true })
  partialRefundUsd?: number;

  @Column({ type: 'jsonb', default: [] })
  evidenceUrls!: string[];

  @Column({ nullable: true })
  resolvedById?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'resolvedById' })
  resolvedBy?: UserEntity;

  @Column({ type: 'timestamp', nullable: true })
  resolvedAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}