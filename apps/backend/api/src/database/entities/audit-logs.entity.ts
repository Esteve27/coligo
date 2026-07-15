import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { UserEntity } from './users.entity';

export enum AuditAction {
  USER_MODERATED = 'user_moderated',
  USER_REACTIVATED = 'user_reactivated',

  MESSAGE_REPORTED = 'message_reported',
  MESSAGE_HIDDEN = 'message_hidden',
  MESSAGE_REPORT_RESOLVED = 'message_report_resolved',

  DISPUTE_UNDER_REVIEW = 'dispute_under_review',
  DISPUTE_RESOLVED = 'dispute_resolved',

  PAYMENT_REFUNDED = 'payment_refunded',
  PAYMENT_PARTIALLY_REFUNDED = 'payment_partially_refunded',
  PAYMENT_RELEASED = 'payment_released',

  SUPPORT_TICKET_CREATED = 'support_ticket_created',
  SUPPORT_TICKET_REPLIED = 'support_ticket_replied',
  SUPPORT_TICKET_STATUS_UPDATED = 'support_ticket_status_updated',

  KYC_FILE_RETENTION_CLEANUP = 'kyc_file_retention_cleanup',
  KYC_FILE_DELETED = 'kyc_file_deleted',
}

export enum AuditTargetType {
  USER = 'user',
  MESSAGE = 'message',
  DISPUTE = 'dispute',
  PAYMENT = 'payment',
  BOOKING = 'booking',
  SUPPORT_TICKET = 'support_ticket',
  KYC_FILE = 'kyc_file',
  SYSTEM = 'system',
}

@Entity('audit_logs')
export class AuditLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ nullable: true })
  actorId?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'actorId' })
  actor?: UserEntity;

  @Column({ nullable: true })
  targetUserId?: string;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'targetUserId' })
  targetUser?: UserEntity;

  @Column({
    type: 'enum',
    enum: AuditAction,
  })
  action!: AuditAction;

  @Column({
    type: 'enum',
    enum: AuditTargetType,
  })
  targetType!: AuditTargetType;

  @Column({ nullable: true })
  targetId?: string;

  @Column({ type: 'text' })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'text', nullable: true })
  reason?: string;

  @Column({ type: 'text', nullable: true })
  adminNote?: string;

  @Column({ nullable: true })
  ipAddress?: string;

  @Column({ type: 'text', nullable: true })
  userAgent?: string;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;
}