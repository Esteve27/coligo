import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserEntity } from './users.entity';

export enum TripStatus {
  PUBLISHED = 'published',
  MATCHED = 'matched',
  BOOKED = 'booked',
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled',
}

@Entity('trips')
export class TripEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true })
  travelerId!: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'travelerId' })
  traveler?: UserEntity;

  @Column({ nullable: true })
  departureCountry!: string;

  @Column({ nullable: true })
  departureCity!: string;

  @Column({ nullable: true })
  arrivalCountry!: string;

  @Column({ nullable: true })
  arrivalCity!: string;

  @Column({ type: 'date', nullable: true })
  departureDate!: string;

  @Column({ type: 'date', nullable: true })
  arrivalDate!: string;

  @Column({ type: 'float', nullable: true })
  availableWeightKg!: number;

  @Column({ type: 'float', nullable: true })
  pricePerKgLocal!: number;

  @Column({ nullable: true })
  pricePerKgCurrency!: string;

  @Column({ type: 'float', nullable: true })
  pricePerKgUsd!: number;

  @Column({ type: 'float', nullable: true })
  grossAmountLocal!: number;

  @Column({ type: 'float', nullable: true })
  platformCommissionRate!: number;

  @Column({ type: 'float', nullable: true })
  platformFeeLocal!: number;

  @Column({ type: 'float', nullable: true })
  travelerPayoutLocal!: number;

  @Column({ type: 'float', nullable: true })
  grossAmountUsd!: number;

  @Column({ type: 'float', nullable: true })
  platformFeeUsd!: number;

  @Column({ type: 'float', nullable: true })
  travelerPayoutUsd!: number;

  @Column({ nullable: true })
  paymentCurrency!: string;

  @Column({ type: 'float', nullable: true })
  exchangeRateFromUsd!: number;

  @Column('simple-array', { nullable: true })
  acceptedCategories?: string[];

  @Column({ type: 'text', nullable: true })
  notes?: string;

  @Column({
    type: 'enum',
    enum: TripStatus,
    default: TripStatus.PUBLISHED,
  })
  status!: TripStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}