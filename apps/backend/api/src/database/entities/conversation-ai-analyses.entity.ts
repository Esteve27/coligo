import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { BookingEntity } from './bookings.entity';
import { UserEntity } from './users.entity';

@Entity('conversation_ai_analyses')
export class ConversationAiAnalysisEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @ManyToOne(() => BookingEntity, { nullable: false })
  @JoinColumn({ name: 'bookingId' })
  booking!: BookingEntity;

  @Column({ nullable: true })
  analyzedById?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'analyzedById' })
  analyzedBy?: UserEntity;

  @Column({ nullable: true })
  suspiciousUserId?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'suspiciousUserId' })
  suspiciousUser?: UserEntity;

  @Column({ default: 'openai' })
  provider!: string;

  @Column({ default: 'unknown' })
  model!: string;

  @Column({ default: false })
  flagged!: boolean;

  @Column({ default: false })
  latestMessageFlagged!: boolean;

  @Column({ nullable: true })
  riskLevel?: string;

  @Column({ type: 'float', default: 0 })
  riskScore!: number;

  @Column({ type: 'jsonb', default: [] })
  detectedIntents!: string[];

  @Column({ type: 'text', nullable: true })
  summary?: string;

  @Column({ type: 'jsonb', default: [] })
  evidence!: string[];

  @Column({ nullable: true })
  recommendedAction?: string;

  @Column({ type: 'text', nullable: true })
  userFacingWarning?: string;

  @Column({ type: 'text', nullable: true })
  adminReason?: string;

  @Column({ type: 'float', default: 0 })
  confidence!: number;

  @Column({ default: false })
  shouldNotifyAdmin!: boolean;

  @Column({ default: false })
  shouldAutoRestrict!: boolean;

  @Column({ type: 'jsonb', default: {} })
  rawAnalysis!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;
}
