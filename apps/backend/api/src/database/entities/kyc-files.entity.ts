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

  /**
   * Clé de stockage interne (<userId>/<fileId>.<ext>). Jamais renvoyée au client.
   * Sert de chemin relatif en local et de nom de blob sur Azure.
   */
  @Column()
  storagePath!: string;

  /**
   * Driver ayant écrit le fichier (local | azure). Nullable pour compatibilité :
   * les anciens fichiers (valeur absente) sont relus en local.
   */
  @Column({ type: 'varchar', length: 16, nullable: true })
  storageProvider?: string;

  @Column({ length: 64 })
  checksumSha256!: string;

  @CreateDateColumn()
  createdAt!: Date;
}
