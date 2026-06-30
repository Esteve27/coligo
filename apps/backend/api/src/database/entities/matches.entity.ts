import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum MatchStatus {
  RECOMMENDED = 'recommended',
  ACCEPTED = 'accepted',
  REJECTED = 'rejected',
  EXPIRED = 'expired',
}

@Entity('matches')
export class MatchEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  tripId!: string;

  @Column()
  parcelId!: string;

  @Column({ type: 'int' })
  score!: number;

  @Column({ type: 'jsonb', default: {} })
  reasons!: Record<string, unknown>;

  @Column({
    type: 'enum',
    enum: MatchStatus,
    default: MatchStatus.RECOMMENDED,
  })
  status!: MatchStatus;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}