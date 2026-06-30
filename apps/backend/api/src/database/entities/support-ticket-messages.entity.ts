import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { SupportTicketEntity } from './support-tickets.entity';
import { UserEntity } from './users.entity';

@Entity('support_ticket_messages')
export class SupportTicketMessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  ticketId!: string;

  @ManyToOne(() => SupportTicketEntity, (ticket) => ticket.messages, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'ticketId' })
  ticket!: SupportTicketEntity;

  @Column()
  senderId!: string;

  @ManyToOne(() => UserEntity, { nullable: false })
  @JoinColumn({ name: 'senderId' })
  sender!: UserEntity;

  @Column({ type: 'text' })
  message!: string;

  @Column({ default: false })
  isAdmin!: boolean;

  @Column({ default: false })
  isInternalNote!: boolean;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;
}