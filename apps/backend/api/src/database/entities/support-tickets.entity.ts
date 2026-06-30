import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SupportTicketMessageEntity } from './support-ticket-messages.entity';
import { UserEntity } from './users.entity';

export enum SupportTicketStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
}

export enum SupportTicketPriority {
  LOW = 'low',
  NORMAL = 'normal',
  HIGH = 'high',
  URGENT = 'urgent',
}

export enum SupportTicketCategory {
  BOOKING = 'booking',
  PAYMENT = 'payment',
  DISPUTE = 'dispute',
  PARCEL = 'parcel',
  TRIP = 'trip',
  ACCOUNT = 'account',
  TECHNICAL = 'technical',
  OTHER = 'other',
}

@Entity('support_tickets')
export class SupportTicketEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  requesterId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'requesterId' })
  requester!: UserEntity;

  @Column({ nullable: true })
  assignedAdminId?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'assignedAdminId' })
  assignedAdmin?: UserEntity;

  @Column({
    type: 'enum',
    enum: SupportTicketStatus,
    default: SupportTicketStatus.OPEN,
  })
  status!: SupportTicketStatus;

  @Column({
    type: 'enum',
    enum: SupportTicketPriority,
    default: SupportTicketPriority.NORMAL,
  })
  priority!: SupportTicketPriority;

  @Column({
    type: 'enum',
    enum: SupportTicketCategory,
    default: SupportTicketCategory.OTHER,
  })
  category!: SupportTicketCategory;

  @Column({ type: 'text' })
  subject!: string;

  @Column({ type: 'text' })
  description!: string;

  @Column({ nullable: true })
  relatedBookingId?: string;

  @Column({ nullable: true })
  relatedParcelId?: string;

  @Column({ nullable: true })
  relatedTripId?: string;

  @Column({ nullable: true })
  relatedPaymentId?: string;

  @Column({ nullable: true })
  relatedDisputeId?: string;

  @Column({ type: 'timestamp', nullable: true })
  lastMessageAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  resolvedAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  closedAt?: Date;

  @Column({ type: 'text', nullable: true })
  adminNote?: string;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @OneToMany(() => SupportTicketMessageEntity, (message) => message.ticket)
  messages!: SupportTicketMessageEntity[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}