import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum UserRole {
  SENDER = 'sender',
  TRAVELER = 'traveler',
  RECIPIENT = 'recipient',
  ADMIN = 'admin',
}

export enum TrustLevel {
  BRONZE = 'bronze',
  SILVER = 'silver',
  GOLD = 'gold',
  PLATINUM = 'platinum',
  DIAMOND = 'diamond',
}

export enum UserAccountStatus {
  ACTIVE = 'active',
  WATCHLIST = 'watchlist',
  RESTRICTED = 'restricted',
  SUSPENDED = 'suspended',
  BANNED = 'banned',
}

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  firstName!: string;

  @Column()
  lastName!: string;

  @Column({ unique: true })
  email!: string;

  @Column({ nullable: true })
  phone?: string;

  @Column({ select: false })
  passwordHash!: string;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.SENDER })
  role!: UserRole;

  @Column({ default: 'Canada' })
  country!: string;

  @Column({ default: 'Quebec' })
  city!: string;

  @Column({ default: 50 })
  trustScore!: number;

  @Column({ type: 'enum', enum: TrustLevel, default: TrustLevel.BRONZE })
  trustLevel!: TrustLevel;

  @Column({
    type: 'enum',
    enum: UserAccountStatus,
    default: UserAccountStatus.ACTIVE,
  })
  accountStatus!: UserAccountStatus;

  @Column({ type: 'text', nullable: true })
  accountRestrictionReason?: string;

  @Column({ type: 'text', nullable: true })
  accountModerationNote?: string;

  @Column({ nullable: true })
  accountModeratedById?: string;

  @Column({ type: 'timestamp', nullable: true })
  accountModeratedAt?: Date;

  @Column({ type: 'timestamp', nullable: true })
  restrictedUntil?: Date;

  @Column({ default: false })
  isEmailVerified!: boolean;

  /** Horodatage de vérification email (source de vérité ; `isEmailVerified` reste synchronisé). */
  @Column({ type: 'timestamp', nullable: true })
  emailVerifiedAt?: Date | null;

  @Column({ default: false })
  isKycVerified!: boolean;

  /**
   * Suppression logique de compte. Renseigné = compte supprimé : login et
   * refresh refusés, PII anonymisées, mais données financières conservées.
   */
  @Column({ type: 'timestamp', nullable: true })
  deletedAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}