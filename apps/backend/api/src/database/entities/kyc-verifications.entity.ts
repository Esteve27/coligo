import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum KycDocumentType {
  PASSPORT = 'passport',
  NATIONAL_ID = 'national_id',
  DRIVER_LICENSE = 'driver_license',
  RESIDENCE_PERMIT = 'residence_permit',
}

export enum KycStatus {
  PENDING = 'pending',
  UNDER_REVIEW = 'under_review',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

@Entity('kyc_verifications')
export class KycVerificationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  userId!: string;

  @Column({
    type: 'enum',
    enum: KycDocumentType,
  })
  documentType!: KycDocumentType;

  /**
   * @deprecated Ancien flux basé sur des URL. Conservé pour compatibilité avec
   * les dossiers existants uniquement : le nouveau flux utilise les *FileId.
   */
  @Column({ nullable: true })
  documentFrontUrl?: string;

  /** @deprecated Voir documentFrontUrl. */
  @Column({ nullable: true })
  documentBackUrl?: string;

  /** @deprecated Voir documentFrontUrl. */
  @Column({ nullable: true })
  selfieUrl?: string;

  /* --- Nouveau flux fichiers privés (LOT 39-B1) --- */

  @Column({ nullable: true })
  documentFrontFileId?: string;

  @Column({ nullable: true })
  documentBackFileId?: string;

  @Column({ nullable: true })
  selfieWithDocumentFileId?: string;

  @Column({ nullable: true })
  documentNumber?: string;

  @Column({ nullable: true })
  documentCountry?: string;

  @Column({ type: 'date', nullable: true })
  documentExpirationDate?: string;

  @Column({
    type: 'enum',
    enum: KycStatus,
    default: KycStatus.PENDING,
  })
  status!: KycStatus;

  @Column({ type: 'text', nullable: true })
  rejectionReason?: string;

  @Column({ nullable: true })
  reviewedById?: string;

  @Column({ type: 'timestamp', nullable: true })
  reviewedAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}