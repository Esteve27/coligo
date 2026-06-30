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

export enum MessageStatus {
  SENT = 'sent',
  READ = 'read',
  ARCHIVED = 'archived',
}

export enum MessageModerationStatus {
  CLEAR = 'clear',
  REPORTED = 'reported',
  HIDDEN = 'hidden',
  RESOLVED = 'resolved',
}

@Entity('messages')
export class MessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @ManyToOne(() => BookingEntity, { nullable: false })
  @JoinColumn({ name: 'bookingId' })
  booking!: BookingEntity;

  @Column()
  senderId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'senderId' })
  sender!: UserEntity;

  @Column()
  recipientId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'recipientId' })
  recipient!: UserEntity;

  @Column({ type: 'text' })
  content!: string;

  @Column({
    type: 'enum',
    enum: MessageStatus,
    default: MessageStatus.SENT,
  })
  status!: MessageStatus;

  @Column({
    type: 'enum',
    enum: MessageModerationStatus,
    default: MessageModerationStatus.CLEAR,
  })
  moderationStatus!: MessageModerationStatus;

  @Column({ default: false })
  isRead!: boolean;

  @Column({ type: 'timestamp', nullable: true })
  readAt?: Date;

  @Column({ default: false })
  isReported!: boolean;

  @Column({ nullable: true })
  reportedById?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'reportedById' })
  reportedBy?: UserEntity;

  @Column({ type: 'text', nullable: true })
  reportReason?: string;

  @Column({ type: 'text', nullable: true })
  reportMessage?: string;

  @Column({ type: 'timestamp', nullable: true })
  reportedAt?: Date;

  @Column({ nullable: true })
  moderatedById?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'moderatedById' })
  moderatedBy?: UserEntity;

  @Column({ type: 'text', nullable: true })
  moderationNote?: string;

  @Column({ type: 'timestamp', nullable: true })
  moderatedAt?: Date;

  @Column({ default: false })
  aiFlagged!: boolean;

  @Column({ nullable: true })
  aiRiskLevel?: string;

  @Column({ type: 'text', nullable: true })
  aiRiskType?: string;

  @Column({ type: 'text', nullable: true })
  aiRecommendation?: string;

  @Column({ type: 'text', nullable: true })
  aiReason?: string;

  @Column({ type: 'float', nullable: true })
  aiConfidence?: number;

  @Column({ type: 'jsonb', default: {} })
  aiAnalysis!: Record<string, unknown>;

  @Column({ type: 'timestamp', nullable: true })
  aiAnalyzedAt?: Date;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}