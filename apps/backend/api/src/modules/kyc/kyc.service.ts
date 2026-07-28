import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  KycDocumentType,
  KycStatus,
  KycVerificationEntity,
} from '../../database/entities/kyc-verifications.entity';
import { KycFileKind } from '../../database/entities/kyc-files.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { ReviewKycDto } from './dto/review-kyc.dto';
import { SubmitKycDto } from './dto/submit-kyc.dto';
import { UploadKycFileDto } from './dto/upload-kyc-file.dto';
import {
  KycStorageService,
  type UploadedKycFile,
} from './kyc-storage.service';
import { NotificationType } from '../../database/entities/notifications.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { EmailsService } from '../emails/emails.service';

@Injectable()
export class KycService {
  constructor(
    @InjectRepository(KycVerificationEntity)
    private readonly kycRepository: Repository<KycVerificationEntity>,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,

    private readonly notificationsService: NotificationsService,

    private readonly emailsService: EmailsService,

    private readonly kycStorageService: KycStorageService,
  ) {}

  async uploadFile(
    user: AuthenticatedUser,
    dto: UploadKycFileDto,
    file?: UploadedKycFile,
  ) {
    return this.kycStorageService.store(user, dto.kind, file);
  }

  async readFile(fileId: string, actor: AuthenticatedUser) {
    const record = await this.kycStorageService.findAuthorizedFile(
      fileId,
      actor,
    );

    const stream = await this.kycStorageService.openStream(record);

    return { record, stream };
  }

  async submit(user: AuthenticatedUser, dto: SubmitKycDto) {
    const existingActiveKyc = await this.kycRepository.findOne({
      where: {
        userId: user.id,
        status: In([KycStatus.PENDING, KycStatus.UNDER_REVIEW]),
      },
    });

    if (existingActiveKyc) {
      throw new BadRequestException(
        'Une vérification KYC est déjà en cours pour cet utilisateur',
      );
    }

    const existingApprovedKyc = await this.kycRepository.findOne({
      where: {
        userId: user.id,
        status: KycStatus.APPROVED,
      },
    });

    if (existingApprovedKyc) {
      throw new BadRequestException(
        'Cet utilisateur est déjà vérifié',
      );
    }

    // Cohérence métier du dossier avant tout accès stockage : champs
    // obligatoires, document non expiré, recto+verso selon le type.
    this.validateKycSubmissionRules(dto);

    // Les fichiers doivent exister, appartenir à l'utilisateur et être du bon type.
    await this.assertOwnedFile(
      dto.documentFrontFileId,
      KycFileKind.DOCUMENT_FRONT,
      user,
    );

    await this.assertOwnedFile(
      dto.selfieWithDocumentFileId,
      KycFileKind.SELFIE_WITH_DOCUMENT,
      user,
    );

    if (dto.documentBackFileId) {
      await this.assertOwnedFile(
        dto.documentBackFileId,
        KycFileKind.DOCUMENT_BACK,
        user,
      );
    }

    const kyc = this.kycRepository.create({
      userId: user.id,
      documentType: dto.documentType,
      documentFrontFileId: dto.documentFrontFileId,
      documentBackFileId: dto.documentBackFileId,
      selfieWithDocumentFileId: dto.selfieWithDocumentFileId,
      documentNumber: dto.documentNumber,
      documentCountry: dto.documentCountry,
      documentExpirationDate: dto.documentExpirationDate,
      status: KycStatus.PENDING,
    });

    // isKycVerified n'est jamais modifié ici : seul PATCH /kyc/:id/review le fait.
    const savedKyc = await this.kycRepository.save(kyc);

    // Accusé de réception : aucune promesse de validation, aucun fileId exposé.
    await this.notificationsService.createForUser({
      userId: user.id,
      title: 'Vérification d’identité soumise',
      message:
        'Votre vérification d’identité a été soumise. Elle sera examinée par l’équipe ColiTrip avant validation.',
      type: NotificationType.KYC,
      data: {
        kycId: savedKyc.id,
        status: savedKyc.status,
      },
    });

    return savedKyc;
  }

  async findMine(user: AuthenticatedUser) {
    // Route utilisateur : renvoie le dossier le plus récent, ou null.
    const kyc = await this.kycRepository.findOne({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });

    return kyc ?? null;
  }

  async findAll(user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.kycRepository.find({
      order: { createdAt: 'DESC' },
    });
  }

  async findOne(id: string, user: AuthenticatedUser) {
    const kyc = await this.kycRepository.findOne({
      where: { id },
    });

    if (!kyc) {
      throw new NotFoundException('Vérification KYC introuvable');
    }

    if (user.role !== 'admin' && kyc.userId !== user.id) {
      throw new ForbiddenException(
        'Vous ne pouvez pas consulter cette vérification KYC',
      );
    }

    return kyc;
  }

  async review(id: string, user: AuthenticatedUser, dto: ReviewKycDto) {
    this.validateAdmin(user);
    this.validateReviewDto(dto);

    const kyc = await this.kycRepository.findOne({
      where: { id },
    });

    if (!kyc) {
      throw new NotFoundException('Vérification KYC introuvable');
    }

    if ([KycStatus.APPROVED, KycStatus.REJECTED].includes(kyc.status)) {
      throw new BadRequestException(
        `Cette vérification KYC est déjà fermée. Statut actuel : ${kyc.status}`,
      );
    }

    const targetUser = await this.usersRepository.findOne({
      where: { id: kyc.userId },
    });

    if (!targetUser) {
      throw new NotFoundException('Utilisateur introuvable');
    }

    kyc.status = dto.status;
    kyc.reviewedById = user.id;
    kyc.reviewedAt = new Date();

    if (dto.status === KycStatus.REJECTED) {
      kyc.rejectionReason = dto.rejectionReason;
      targetUser.isKycVerified = false;
    }

    if (dto.status === KycStatus.APPROVED) {
      kyc.rejectionReason = undefined;
      targetUser.isKycVerified = true;
    }

    await this.usersRepository.save(targetUser);

    const savedKyc = await this.kycRepository.save(kyc);

    await this.notificationsService.createForUser({
      userId: targetUser.id,
      title:
        savedKyc.status === KycStatus.APPROVED
          ? 'KYC approuvé'
          : 'KYC rejeté',
      message:
        savedKyc.status === KycStatus.APPROVED
          ? "Votre vérification d'identité a été approuvée."
          : `Votre vérification d'identité a été rejetée. Raison : ${savedKyc.rejectionReason}`,
      type: NotificationType.KYC,
      data: {
        kycId: savedKyc.id,
        status: savedKyc.status,
        rejectionReason: savedKyc.rejectionReason ?? null,
      },
    });

    await this.sendKycReviewEmail(savedKyc, targetUser);

    return savedKyc;
  }

  private async sendKycReviewEmail(
    kyc: KycVerificationEntity,
    user: UserEntity,
  ) {
    if (!user.email?.trim()) {
      return;
    }

    const input = {
      to: user.email,
      toUserId: user.id,
      userFirstName: user.firstName,
      kycId: kyc.id,
      status: kyc.status,
      rejectionReason: kyc.rejectionReason,
      kycUrl: this.buildKycUrl(),
    };

    if (kyc.status === KycStatus.APPROVED) {
      await this.emailsService.sendKycApprovedEmail(input);
      return;
    }

    if (kyc.status === KycStatus.REJECTED) {
      await this.emailsService.sendKycRejectedEmail(input);
    }
  }

  private buildKycUrl() {
    const baseUrl =
      process.env.PUBLIC_WEB_APP_URL?.trim() || 'http://localhost:3000';

    return `${baseUrl.replace(/\/$/, '')}/kyc`;
  }

  /**
   * Types de documents qui exigent recto ET verso. Le passeport en est exclu :
   * seule sa page d'identité est nécessaire (règle métier KYC manuel).
   */
  private static readonly DOCUMENTS_REQUIRING_BACK: KycDocumentType[] = [
    KycDocumentType.NATIONAL_ID,
    KycDocumentType.DRIVER_LICENSE,
    KycDocumentType.RESIDENCE_PERMIT,
  ];

  /**
   * Renforcement de la validation métier du KYC manuel (aucun prestataire
   * externe, aucun automatisme) : le dossier doit être complet et cohérent
   * avant d'être enregistré pour examen admin.
   */
  private validateKycSubmissionRules(dto: SubmitKycDto) {
    if (!dto.documentNumber?.trim()) {
      throw new BadRequestException('Le numéro du document est obligatoire.');
    }

    if (!dto.documentCountry?.trim()) {
      throw new BadRequestException(
        'Le pays de délivrance du document est obligatoire.',
      );
    }

    const expirationIsoDate = this.normalizeIsoDate(dto.documentExpirationDate);

    if (!expirationIsoDate) {
      throw new BadRequestException(
        "La date d'expiration du document est obligatoire.",
      );
    }

    if (expirationIsoDate < this.todayIsoDate()) {
      throw new BadRequestException(
        'Ce document est expiré : sa date d’expiration est passée.',
      );
    }

    if (
      KycService.DOCUMENTS_REQUIRING_BACK.includes(dto.documentType) &&
      !dto.documentBackFileId
    ) {
      throw new BadRequestException(
        'Ce type de document exige le recto ET le verso (verso manquant).',
      );
    }
  }

  private todayIsoDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private normalizeIsoDate(value: unknown): string | null {
    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      return Number.isNaN(value.getTime())
        ? null
        : value.toISOString().slice(0, 10);
    }

    const normalized = String(value).trim().slice(0, 10);

    return normalized.length === 10 ? normalized : null;
  }

  /**
   * Vérifie qu'un fileId existe, appartient bien à l'utilisateur qui soumet,
   * et correspond au type de document attendu.
   */
  private async assertOwnedFile(
    fileId: string,
    expectedKind: KycFileKind,
    user: AuthenticatedUser,
  ) {
    const record = await this.kycStorageService.findAuthorizedFile(
      fileId,
      user,
    );

    if (record.userId !== user.id) {
      throw new BadRequestException('Fichier invalide.');
    }

    if (record.kind !== expectedKind) {
      throw new BadRequestException(
        `Le fichier fourni n'est pas du type attendu (${expectedKind}).`,
      );
    }

    return record;
  }

  private validateReviewDto(dto: ReviewKycDto) {
    const allowedStatuses = [KycStatus.APPROVED, KycStatus.REJECTED];

    if (!allowedStatuses.includes(dto.status)) {
      throw new BadRequestException({
        message: 'Statut KYC invalide',
        allowedStatuses,
      });
    }

    if (
      dto.status === KycStatus.REJECTED &&
      (!dto.rejectionReason || dto.rejectionReason.trim().length < 10)
    ) {
      throw new BadRequestException(
        'Une raison de rejet de 10 caractères minimum est obligatoire',
      );
    }
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action',
      );
    }
  }
}