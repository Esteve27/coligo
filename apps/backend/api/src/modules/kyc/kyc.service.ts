import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import {
  KycStatus,
  KycVerificationEntity,
} from '../../database/entities/kyc-verifications.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { ReviewKycDto } from './dto/review-kyc.dto';
import { SubmitKycDto } from './dto/submit-kyc.dto';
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
  ) {}

  async submit(user: AuthenticatedUser, dto: SubmitKycDto) {
    this.validateSubmitDto(dto);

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

    const kyc = this.kycRepository.create({
      userId: user.id,
      documentType: dto.documentType,
      documentFrontUrl: dto.documentFrontUrl,
      documentBackUrl: dto.documentBackUrl,
      selfieUrl: dto.selfieUrl,
      status: KycStatus.PENDING,
    });

    return this.kycRepository.save(kyc);
  }

  async findMine(user: AuthenticatedUser) {
    return this.kycRepository.find({
      where: { userId: user.id },
      order: { createdAt: 'DESC' },
    });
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
      throw new BadRequestException(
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

  private validateSubmitDto(dto: SubmitKycDto) {
    if (!dto.documentType) {
      throw new BadRequestException('Le type de document est obligatoire');
    }

    if (!dto.documentFrontUrl || dto.documentFrontUrl.trim().length < 5) {
      throw new BadRequestException(
        'Le recto du document est obligatoire',
      );
    }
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
      throw new BadRequestException(
        'Seul un administrateur peut effectuer cette action',
      );
    }
  }
}