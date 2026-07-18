import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

/**
 * Jeton de rafraîchissement.
 *
 * Le token brut n'est JAMAIS stocké : seule son empreinte (`tokenHash`,
 * bcrypt) est persistée. Le token brut n'est renvoyé qu'une fois au client,
 * au moment de son émission.
 */
@Entity('refresh_tokens')
export class RefreshTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  userId!: string;

  /** Empreinte bcrypt du token brut. Jamais le token lui-même. */
  @Column()
  tokenHash!: string;

  @Column({ type: 'timestamp' })
  expiresAt!: Date;

  /** Renseigné à la révocation (logout, reset password, suppression compte). */
  @Column({ type: 'timestamp', nullable: true })
  revokedAt?: Date | null;

  /** Rotation : id du token qui remplace celui-ci (si rotation activée). */
  @Column({ type: 'uuid', nullable: true })
  replacedByTokenId?: string | null;

  @Column({ type: 'text', nullable: true })
  userAgent?: string | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  ipAddress?: string | null;

  @CreateDateColumn()
  createdAt!: Date;
}
