import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum KycFileKind {
  DOCUMENT_FRONT = 'document_front',
  DOCUMENT_BACK = 'document_back',
  SELFIE_WITH_DOCUMENT = 'selfie_with_document',
}

@Entity('kyc_files')
export class KycFileEntity {
  /** Identifiant opaque exposé au client. Ne révèle aucun chemin. */
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  userId!: string;

  @Column({
    type: 'enum',
    enum: KycFileKind,
  })
  kind!: KycFileKind;

  @Column()
  mimeType!: string;

  @Column({ type: 'int' })
  sizeBytes!: number;

  /** Chemin relatif interne (<userId>/<fileId>.<ext>). Jamais renvoyé au client. */
  @Column()
  storagePath!: string;

  @Column({ length: 64 })
  checksumSha256!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
