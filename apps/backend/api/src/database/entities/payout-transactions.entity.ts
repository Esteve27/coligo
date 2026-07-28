import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum PayoutProvider {
  STRIPE_CONNECT = 'stripe_connect',
  MANUAL = 'manual',
}

/**
 * Cycle de vie d'un versement voyageur :
 *   PAYABLE  → à traiter (aucun argent envoyé)
 *   PENDING  → en traitement par l'équipe (valeur historique : « processing »)
 *   PAID     → versement réellement exécuté et marqué payé par un administrateur
 *   FAILED   → versement échoué
 *   CANCELLED→ versement annulé
 *
 * PAYABLE n'est jamais « payé ». Tant que Stripe Connect n'est pas branché,
 * PAID signifie « versement effectué hors plateforme puis constaté ici ».
 */
export enum PayoutStatus {
  PAYABLE = 'payable',
  PENDING = 'pending',
  PAID = 'paid',
  FAILED = 'failed',
  CANCELLED = 'cancelled',
}

@Entity('payout_transactions')
// Un booking ne peut porter qu'UN seul versement voyageur. Cette unicité au
// niveau base est la garantie atomique contre le double versement : sous deux
// requêtes de release concurrentes, PostgreSQL laisse passer une seule
// insertion, la seconde échoue (23505) et est traitée de façon idempotente.
@Index('UQ_payout_transactions_booking', ['bookingId'], { unique: true })
export class PayoutTransactionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  bookingId!: string;

  @Column()
  travelerId!: string;

  @Column()
  senderId!: string;

  @Column()
  parcelId!: string;

  @Column()
  tripId!: string;

  @Column({ type: 'decimal', precision: 10, scale: 2 })
  amountUsd!: number;

  @Column({ default: 'USD' })
  currency!: string;

  /** Stripe Connect n'est pas branché : les versements sont traités manuellement. */
  @Column({
    type: 'enum',
    enum: PayoutProvider,
    default: PayoutProvider.MANUAL,
  })
  provider!: PayoutProvider;

  @Column({ nullable: true })
  providerTransferId?: string;

  @Column({
    type: 'enum',
    enum: PayoutStatus,
    default: PayoutStatus.PAYABLE,
  })
  status!: PayoutStatus;

  @Column({ type: 'jsonb', default: {} })
  metadata!: Record<string, unknown>;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}