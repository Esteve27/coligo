import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum ReviewType {
  SENDER_TO_TRAVELER = 'sender_to_traveler',
  TRAVELER_TO_SENDER = 'traveler_to_sender',
}

@Entity('reviews')
export class ReviewEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @Column()
  reviewerId!: string;

  @Column()
  targetUserId!: string;

  @Column({
    type: 'enum',
    enum: ReviewType,
  })
  type!: ReviewType;

  @Column({ type: 'int' })
  rating!: number;

  @Column({ type: 'text', nullable: true })
  comment?: string;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}