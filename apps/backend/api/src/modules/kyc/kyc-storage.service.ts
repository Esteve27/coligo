import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'crypto';
import { join } from 'path';
import { Repository } from 'typeorm';
import {
  KycFileEntity,
  KycFileKind,
} from '../../database/entities/kyc-files.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { PrivateStorageService } from '../storage/private-storage.service';
import { PrivateStorageDriver } from '../storage/private-storage.types';

/**
 * Type local minimal du fichier fourni par FileInterceptor.
 * @types/multer n'est pas installé et multer n'est pas résolvable depuis ce
 * package (isolation pnpm) : on ne dépend donc pas de Express.Multer.File.
 */
export type UploadedKycFile = {
  originalname?: string;
  mimetype?: string;
  size?: number;
  buffer?: Buffer;
};

export const KYC_MAX_FILE_BYTES = 8 * 1024 * 1024;

type DetectedType = {
  mimeType: string;
  extension: string;
};

const DOCUMENT_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const SELFIE_MIME_TYPES = ['image/jpeg', 'image/png'];

@Injectable()
export class KycStorageService {
  constructor(
    @InjectRepository(KycFileEntity)
    private readonly kycFilesRepository: Repository<KycFileEntity>,

    private readonly privateStorage: PrivateStorageService,
  ) {}

  async store(
    user: AuthenticatedUser,
    kind: KycFileKind,
    file?: UploadedKycFile,
  ) {
    if (!file?.buffer?.length) {
      throw new BadRequestException('Aucun fichier reçu.');
    }

    if (file.buffer.length > KYC_MAX_FILE_BYTES) {
      throw new BadRequestException(
        'Le fichier dépasse la taille maximale autorisée de 8 Mo.',
      );
    }

    // Le type réel vient du contenu, jamais de l'extension ni du nom client.
    const detected = this.detectType(file.buffer);

    if (!detected) {
      throw new BadRequestException(
        'Format de fichier non reconnu. Formats acceptés : JPG, PNG ou PDF.',
      );
    }

    const allowedMimeTypes =
      kind === KycFileKind.SELFIE_WITH_DOCUMENT
        ? SELFIE_MIME_TYPES
        : DOCUMENT_MIME_TYPES;

    if (!allowedMimeTypes.includes(detected.mimeType)) {
      throw new BadRequestException(
        kind === KycFileKind.SELFIE_WITH_DOCUMENT
          ? 'La photo de vérification doit être une image JPG ou PNG.'
          : 'Le document doit être un fichier JPG, PNG ou PDF.',
      );
    }

    // Le type annoncé par le client doit correspondre au contenu réel.
    if (file.mimetype && file.mimetype !== detected.mimeType) {
      throw new BadRequestException(
        'Le type du fichier ne correspond pas à son contenu.',
      );
    }

    // La clé reste `<userId>/<fileId>.<ext>` : chemin relatif en local, nom de
    // blob sur Azure. Le fileId aléatoire empêche tout écrasement ciblé.
    const fileId = randomUUID();
    const storageKey = join(user.id, `${fileId}.${detected.extension}`);

    const { driver } = await this.privateStorage.save(storageKey, file.buffer);

    const record = this.kycFilesRepository.create({
      id: fileId,
      userId: user.id,
      kind,
      mimeType: detected.mimeType,
      sizeBytes: file.buffer.length,
      storagePath: storageKey,
      storageProvider: driver,
      checksumSha256: createHash('sha256').update(file.buffer).digest('hex'),
    });

    const savedRecord = await this.kycFilesRepository.save(record);

    // Aucun chemin, aucune URL : uniquement un identifiant opaque.
    return {
      fileId: savedRecord.id,
      kind: savedRecord.kind,
      mimeType: savedRecord.mimeType,
      sizeBytes: savedRecord.sizeBytes,
    };
  }

  /** Retrouve un fichier en vérifiant l'accès : propriétaire ou admin uniquement. */
  async findAuthorizedFile(fileId: string, actor: AuthenticatedUser) {
    if (!this.isUuid(fileId)) {
      throw new NotFoundException('Fichier introuvable.');
    }

    const record = await this.kycFilesRepository.findOne({
      where: { id: fileId },
    });

    if (!record) {
      throw new NotFoundException('Fichier introuvable.');
    }

    if (actor.role !== 'admin' && record.userId !== actor.id) {
      throw new ForbiddenException('Accès refusé à ce fichier.');
    }

    return record;
  }

  async openStream(record: KycFileEntity) {
    // Chaque fichier est relu par le driver qui l'a écrit : un fichier local
    // reste lisible même après bascule en mode azure. Driver absent = local.
    const driver = (record.storageProvider ?? 'local') as PrivateStorageDriver;

    return this.privateStorage.createReadStream(record.storagePath, driver);
  }

  private detectType(buffer: Buffer): DetectedType | null {
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    ) {
      return { mimeType: 'image/jpeg', extension: 'jpg' };
    }

    const pngSignature = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);

    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(pngSignature)) {
      return { mimeType: 'image/png', extension: 'png' };
    }

    if (buffer.length >= 5 && buffer.subarray(0, 5).toString() === '%PDF-') {
      return { mimeType: 'application/pdf', extension: 'pdf' };
    }

    return null;
  }

  private isUuid(value: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    );
  }
}
