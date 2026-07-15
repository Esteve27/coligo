import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import {
  AuditAction,
  AuditTargetType,
} from '../../database/entities/audit-logs.entity';
import { KycFileEntity } from '../../database/entities/kyc-files.entity';
import {
  KycStatus,
  KycVerificationEntity,
} from '../../database/entities/kyc-verifications.entity';
import {
  RETENTION,
  daysToMillis,
} from '../../common/retention/retention.config';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { AuditLogsService } from '../audit-logs/audit-logs.service';
import { PrivateStorageService } from '../storage/private-storage.service';
import { PrivateStorageDriver } from '../storage/private-storage.types';

type DeletionReason = 'orphan' | 'rejected';

type Candidate = {
  fileId: string;
  userId: string;
  reason: DeletionReason;
  ageDays: number;
};

export type RetentionCleanupOptions = {
  dryRun?: boolean;
  olderThanDays?: number;
  limit?: number;
};

export type RetentionCleanupReport = {
  dryRun: boolean;
  olderThanDays: number;
  limit: number;
  scannedFiles: number;
  candidates: Candidate[];
  deleted: Candidate[];
  skipped: Array<{ fileId: string; userId: string; reason: string }>;
  errors: Array<{ fileId: string; error: string }>;
};

@Injectable()
export class KycRetentionService {
  private readonly logger = new Logger(KycRetentionService.name);

  constructor(
    @InjectRepository(KycFileEntity)
    private readonly kycFilesRepository: Repository<KycFileEntity>,

    @InjectRepository(KycVerificationEntity)
    private readonly kycRepository: Repository<KycVerificationEntity>,

    private readonly privateStorage: PrivateStorageService,
    private readonly auditLogsService: AuditLogsService,
  ) {}

  /**
   * Nettoyage prudent des fichiers KYC obsolètes.
   *
   * - dryRun par défaut : rien n'est supprimé, seul un rapport est produit.
   * - La suppression réelle exige ENABLE_RETENTION_MAINTENANCE=true.
   * - Un fichier référencé par un dossier en attente, en revue ou approuvé
   *   n'est jamais candidat.
   * - Un plancher d'âge protège les fichiers récents.
   */
  async cleanup(
    options: RetentionCleanupOptions,
    admin: AuthenticatedUser,
  ): Promise<RetentionCleanupReport> {
    this.validateAdmin(admin);

    const dryRun = options.dryRun !== false; // défaut : true

    if (!dryRun && !RETENTION.maintenanceEnabled) {
      throw new ForbiddenException(
        'La suppression réelle est désactivée. Activez ENABLE_RETENTION_MAINTENANCE=true pour l’autoriser.',
      );
    }

    const minAge = RETENTION.kycMinimumFileAgeDays;
    const requestedAge = Number(options.olderThanDays);
    const olderThanDays = Math.max(
      Number.isFinite(requestedAge) && requestedAge > 0
        ? Math.floor(requestedAge)
        : minAge,
      minAge,
    );

    const requestedLimit = Number(options.limit);
    const limit = Math.min(
      Number.isFinite(requestedLimit) && requestedLimit > 0
        ? Math.floor(requestedLimit)
        : RETENTION.maxCleanupBatch,
      RETENTION.maxCleanupBatch,
    );

    const threshold = new Date(Date.now() - daysToMillis(olderThanDays));

    // On ne considère que des fichiers assez anciens : les récents sont exclus
    // en base, jamais chargés.
    const oldFiles = await this.kycFilesRepository.find({
      where: { createdAt: LessThan(threshold) },
      order: { createdAt: 'ASC' },
    });

    const { protectedFileIds, rejectedFileThresholds } =
      await this.buildReferenceIndex();

    const candidates: Candidate[] = [];

    for (const file of oldFiles) {
      if (candidates.length >= limit) break;

      // Jamais un fichier encore rattaché à un dossier actif.
      if (protectedFileIds.has(file.id)) {
        continue;
      }

      const rejectedAt = rejectedFileThresholds.get(file.id);
      const ageDays = this.ageInDays(file.createdAt);

      if (rejectedAt) {
        // Fichier d'un dossier refusé : attendre la rétention dédiée.
        const rejectedRetentionMs = daysToMillis(
          RETENTION.kycRejectedFileRetentionDays,
        );

        if (Date.now() - rejectedAt.getTime() < rejectedRetentionMs) {
          continue;
        }

        candidates.push({
          fileId: file.id,
          userId: file.userId,
          reason: 'rejected',
          ageDays,
        });

        continue;
      }

      // Fichier orphelin : non référencé par aucun dossier.
      if (ageDays >= RETENTION.kycOrphanFileRetentionDays) {
        candidates.push({
          fileId: file.id,
          userId: file.userId,
          reason: 'orphan',
          ageDays,
        });
      }
    }

    const report: RetentionCleanupReport = {
      dryRun,
      olderThanDays,
      limit,
      scannedFiles: oldFiles.length,
      candidates,
      deleted: [],
      skipped: [],
      errors: [],
    };

    if (!dryRun) {
      await this.applyDeletion(candidates, report);
    }

    // Audit : jamais de chemin, ni de contenu, ni de secret.
    await this.auditLogsService.create({
      actor: admin,
      action: AuditAction.KYC_FILE_RETENTION_CLEANUP,
      targetType: AuditTargetType.KYC_FILE,
      title: 'Nettoyage de rétention KYC',
      description: dryRun
        ? 'Simulation de nettoyage KYC (dryRun).'
        : 'Nettoyage KYC réel exécuté.',
      metadata: {
        dryRun,
        olderThanDays,
        limit,
        scannedFiles: report.scannedFiles,
        candidateCount: candidates.length,
        deletedCount: report.deleted.length,
        errorCount: report.errors.length,
      },
    });

    return report;
  }

  private async applyDeletion(
    candidates: Candidate[],
    report: RetentionCleanupReport,
  ) {
    for (const candidate of candidates) {
      const file = await this.kycFilesRepository.findOne({
        where: { id: candidate.fileId },
      });

      if (!file) {
        report.skipped.push({
          fileId: candidate.fileId,
          userId: candidate.userId,
          reason: 'Fichier déjà supprimé.',
        });

        continue;
      }

      const driver = (file.storageProvider ?? 'local') as PrivateStorageDriver;

      try {
        // Ordre prudent : d'abord le fichier privé, puis la ligne en base.
        await this.privateStorage.delete(file.storagePath, driver);
        await this.kycFilesRepository.delete({ id: file.id });

        report.deleted.push(candidate);

        await this.auditLogsService.create({
          action: AuditAction.KYC_FILE_DELETED,
          targetType: AuditTargetType.KYC_FILE,
          targetId: candidate.fileId,
          targetUserId: candidate.userId,
          title: 'Fichier KYC supprimé (rétention)',
          description: `Fichier KYC supprimé — motif : ${candidate.reason}.`,
          metadata: {
            reason: candidate.reason,
            ageDays: candidate.ageDays,
          },
        });
      } catch (error) {
        // La ligne en base reste intacte si le stockage échoue : pas d'orphelin.
        this.logger.warn(
          `Échec de suppression d'un fichier KYC (id masqué en base). ${
            error instanceof Error ? error.name : 'Erreur inconnue'
          }`,
        );

        report.errors.push({
          fileId: candidate.fileId,
          error: 'Suppression du fichier impossible.',
        });
      }
    }
  }

  /**
   * Indexe les références de fichiers par les dossiers KYC :
   * - protectedFileIds : rattachés à un dossier en attente / en revue / approuvé ;
   * - rejectedFileThresholds : rattachés à un dossier refusé (date de décision).
   */
  private async buildReferenceIndex() {
    const verifications = await this.kycRepository.find();

    const protectedFileIds = new Set<string>();
    const rejectedFileThresholds = new Map<string, Date>();

    for (const verification of verifications) {
      const fileIds = [
        verification.documentFrontFileId,
        verification.documentBackFileId,
        verification.selfieWithDocumentFileId,
      ].filter((id): id is string => Boolean(id));

      const isProtected =
        verification.status === KycStatus.PENDING ||
        verification.status === KycStatus.UNDER_REVIEW ||
        verification.status === KycStatus.APPROVED;

      for (const fileId of fileIds) {
        if (isProtected) {
          protectedFileIds.add(fileId);
          continue;
        }

        if (verification.status === KycStatus.REJECTED) {
          const decidedAt =
            verification.reviewedAt ??
            verification.updatedAt ??
            verification.createdAt;

          const existing = rejectedFileThresholds.get(fileId);

          // On retient la décision la plus récente pour ce fichier.
          if (!existing || decidedAt > existing) {
            rejectedFileThresholds.set(fileId, decidedAt);
          }
        }
      }
    }

    return { protectedFileIds, rejectedFileThresholds };
  }

  private ageInDays(createdAt: Date) {
    return Math.floor(
      (Date.now() - new Date(createdAt).getTime()) / daysToMillis(1),
    );
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut effectuer cette action.',
      );
    }
  }
}
