import { BadRequestException } from '@nestjs/common';
import { KycService } from './kyc.service';
import { KycDocumentType } from '../../database/entities/kyc-verifications.entity';
import { KycFileKind } from '../../database/entities/kyc-files.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';
import { SubmitKycDto } from './dto/submit-kyc.dto';

/**
 * Renforcement de la validation métier du KYC manuel (PHASE 90-A).
 *
 * `KycService.submit` ne validait ni les champs obligatoires (numéro, pays,
 * expiration), ni l'expiration du document, ni la présence du verso pour les
 * documents recto/verso. Ces tests figent les nouvelles règles, sans toucher
 * au workflow admin, aux statuts, ni aux routes.
 */
describe('KycService.submit — validation métier', () => {
  const USER_ID = 'user-1';

  function isoDate(offsetDays: number): string {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + offsetDays);
    return d.toISOString().slice(0, 10);
  }

  const FILE_KINDS: Record<string, KycFileKind> = {
    'front-file': KycFileKind.DOCUMENT_FRONT,
    'back-file': KycFileKind.DOCUMENT_BACK,
    'selfie-file': KycFileKind.SELFIE_WITH_DOCUMENT,
  };

  function buildService() {
    const kycRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((entity) => entity),
      save: jest
        .fn()
        .mockImplementation(async (entity) => ({ id: 'kyc-1', ...entity })),
    };

    const notificationsService = {
      createForUser: jest.fn().mockResolvedValue(undefined),
    };

    const kycStorageService = {
      findAuthorizedFile: jest.fn().mockImplementation(async (fileId: string) => ({
        id: fileId,
        userId: USER_ID,
        kind: FILE_KINDS[fileId],
      })),
    };

    const service = new KycService(
      kycRepository as never,
      {} as never, // usersRepository (non utilisé par submit)
      notificationsService as never,
      {} as never, // emailsService (non utilisé par submit)
      kycStorageService as never,
    );

    return { service, kycRepository, kycStorageService };
  }

  function baseDto(overrides: Partial<SubmitKycDto> = {}): SubmitKycDto {
    return {
      documentType: KycDocumentType.PASSPORT,
      documentFrontFileId: 'front-file',
      selfieWithDocumentFileId: 'selfie-file',
      documentNumber: 'X1234567',
      documentCountry: 'Canada',
      documentExpirationDate: isoDate(365),
      ...overrides,
    } as SubmitKycDto;
  }

  const user: AuthenticatedUser = {
    id: USER_ID,
    email: `${USER_ID}@example.com`,
    role: 'user',
    accountStatus: UserAccountStatus.ACTIVE,
  };

  it('refuse un document expiré', async () => {
    const { service, kycRepository } = buildService();

    await expect(
      service.submit(
        user,
        baseDto({ documentExpirationDate: isoDate(-1) }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(kycRepository.save).not.toHaveBeenCalled();
  });

  it('refuse un numéro de document manquant', async () => {
    const { service, kycRepository } = buildService();

    await expect(
      service.submit(user, baseDto({ documentNumber: undefined })),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(kycRepository.save).not.toHaveBeenCalled();
  });

  it('refuse un pays de délivrance manquant', async () => {
    const { service, kycRepository } = buildService();

    await expect(
      service.submit(user, baseDto({ documentCountry: '   ' })),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(kycRepository.save).not.toHaveBeenCalled();
  });

  it('refuse une carte d’identité sans verso', async () => {
    const { service, kycRepository } = buildService();

    await expect(
      service.submit(
        user,
        baseDto({
          documentType: KycDocumentType.NATIONAL_ID,
          documentBackFileId: undefined,
        }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(kycRepository.save).not.toHaveBeenCalled();
  });

  it('accepte un passeport valide (page d’identité seule)', async () => {
    const { service, kycRepository } = buildService();

    const result = await service.submit(user, baseDto());

    expect(kycRepository.save).toHaveBeenCalledTimes(1);
    expect((result as { documentType: KycDocumentType }).documentType).toBe(
      KycDocumentType.PASSPORT,
    );
  });

  it('accepte un dossier complet (carte d’identité recto + verso)', async () => {
    const { service, kycRepository } = buildService();

    const result = await service.submit(
      user,
      baseDto({
        documentType: KycDocumentType.NATIONAL_ID,
        documentBackFileId: 'back-file',
      }),
    );

    expect(kycRepository.save).toHaveBeenCalledTimes(1);
    expect((result as { documentBackFileId?: string }).documentBackFileId).toBe(
      'back-file',
    );
  });
});
