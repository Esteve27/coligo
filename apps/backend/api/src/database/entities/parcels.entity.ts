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

export enum ParcelStatus {
  DRAFT = 'draft',
  PUBLISHED = 'published',
  MATCHED = 'matched',
  BOOKED = 'booked',
  PICKED_UP = 'picked_up',
  IN_TRANSIT = 'in_transit',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  DISPUTED = 'disputed',
}

export enum InsuranceLevel {
  NONE = 'none',
  BASIC = 'basic',
  STANDARD = 'standard',
  PREMIUM = 'premium',
}

@Entity('parcels')
export class ParcelEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true })
  senderId?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'senderId' })
  sender?: UserEntity;

  @Column({ nullable: true })
  title?: string;

  @Column({ nullable: true })
  category?: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'float', nullable: true })
  weightKg?: number;

  @Column({ type: 'float', nullable: true })
  declaredValueLocal?: number;

  @Column({ nullable: true })
  declaredValueCurrency?: string;

  @Column({ type: 'float', nullable: true })
  declaredValueUsd?: number;

  @Column({ nullable: true })
  paymentCurrency?: string;

  @Column({ type: 'float', nullable: true })
  exchangeRateFromUsd?: number;

  @Column({ nullable: true })
  departureCountry?: string;

  @Column({ nullable: true })
  departureCity?: string;

  @Column({ nullable: true })
  arrivalCountry?: string;

  @Column({ nullable: true })
  arrivalCity?: string;

  @Column({ nullable: true })
  recipientName?: string;

  @Column({ nullable: true })
  recipientPhone?: string;

  @Column({
    type: 'enum',
    enum: InsuranceLevel,
    default: InsuranceLevel.NONE,
  })
  insuranceLevel!: InsuranceLevel;

  @Column('simple-array', { nullable: true })
  photoUrls?: string[];

  @Column({ nullable: true })
  safeScanVideoUrl?: string;

  @Column({ type: 'text', nullable: true })
  specialInstructions?: string;

  @Column({
    type: 'enum',
    enum: ParcelStatus,
    default: ParcelStatus.PUBLISHED,
  })
  status!: ParcelStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}