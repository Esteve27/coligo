import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ParcelEntity } from './parcels.entity';
import { TripEntity } from './trips.entity';
import { UserEntity } from './users.entity';

export enum BookingStatus {
  PENDING = 'pending',
  ACCEPTED = 'accepted',
  PICKED_UP = 'picked_up',
  IN_TRANSIT = 'in_transit',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  DISPUTED = 'disputed',
}

export enum BookingPaymentStatus {
  UNPAID = 'unpaid',
  PENDING = 'pending',
  PAID = 'paid',
  RELEASED = 'released',
  REFUNDED = 'refunded',
  FAILED = 'failed',
}

@Entity('bookings')
export class BookingEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true })
  matchId!: string;

  @Column({ nullable: true })
  parcelId!: string;

  @ManyToOne(() => ParcelEntity, { nullable: true })
  @JoinColumn({ name: 'parcelId' })
  parcel?: ParcelEntity;

  @Column({ nullable: true })
  tripId!: string;

  @ManyToOne(() => TripEntity, { nullable: true })
  @JoinColumn({ name: 'tripId' })
  trip?: TripEntity;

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

  @Column({
    type: 'enum',
    enum: BookingStatus,
    default: BookingStatus.PENDING,
  })
  status!: BookingStatus;

  @Column({
    type: 'enum',
    enum: BookingPaymentStatus,
    default: BookingPaymentStatus.PENDING,
  })
  paymentStatus!: BookingPaymentStatus;

  @Column({ nullable: true })
  pickupCode?: string;

  @Column({ nullable: true })
  deliveryCode?: string;

  @Column({ type: 'timestamp', nullable: true })
  pickupConfirmedAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  deliveryConfirmedAt?: Date;

  @Column({ nullable: true })
  currency?: string;

  @Column({ type: 'float', nullable: true })
  priceLocal?: number;

  @Column({ type: 'float', nullable: true })
  transportPriceLocal?: number;

  @Column({ type: 'float', nullable: true })
  platformFeeLocal?: number;

  @Column({ type: 'float', nullable: true })
  platformFixedFeeLocal?: number;

  @Column({ type: 'float', nullable: true })
  platformCommissionLocal?: number;

  @Column({ type: 'float', nullable: true })
  platformCommissionRate?: number;

  @Column({ type: 'float', nullable: true })
  travelerPayoutLocal?: number;

  @Column({ type: 'float', nullable: true })
  weightFeeLocal?: number;

  @Column({ type: 'float', nullable: true })
  priceUsd?: number;

  @Column({ type: 'float', nullable: true })
  transportPriceUsd?: number;

  @Column({ type: 'float', nullable: true })
  platformFeeUsd?: number;

  @Column({ type: 'float', nullable: true })
  platformFixedFeeUsd?: number;

  @Column({ type: 'float', nullable: true })
  platformCommissionUsd?: number;

  @Column({ type: 'float', nullable: true })
  travelerPayoutUsd?: number;

  @Column({ type: 'float', nullable: true })
  weightFeeUsd?: number;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}