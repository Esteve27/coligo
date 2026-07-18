import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { Repository } from 'typeorm';
import { EmailVerificationTokenEntity } from '../../database/entities/email-verification-tokens.entity';
import { PasswordResetTokenEntity } from '../../database/entities/password-reset-tokens.entity';
import { RefreshTokenEntity } from '../../database/entities/refresh-tokens.entity';

/** Durées de vie (documentées dans phase-55). */
export const REFRESH_TOKEN_TTL_DAYS = 30;
export const PASSWORD_RESET_TTL_MINUTES = 45;
export const EMAIL_VERIFICATION_TTL_HOURS = 48;

type IssuedToken = { rawToken: string; entityId: string };

/**
 * Génération et vérification de jetons opaques (refresh, reset, vérif email).
 *
 * Principe : le token brut a la forme `<id>.<secret>`. Seul l'empreinte bcrypt
 * du `secret` est stockée (`tokenHash`). À la vérification, on retrouve la ligne
 * par `id` (sans scan) puis on compare le `secret` au hash. Le token brut n'est
 * donc jamais persisté ni journalisé.
 */
@Injectable()
export class TokensService {
  constructor(
    @InjectRepository(RefreshTokenEntity)
    private readonly refreshTokens: Repository<RefreshTokenEntity>,

    @InjectRepository(PasswordResetTokenEntity)
    private readonly passwordResetTokens: Repository<PasswordResetTokenEntity>,

    @InjectRepository(EmailVerificationTokenEntity)
    private readonly emailVerificationTokens: Repository<EmailVerificationTokenEntity>,
  ) {}

  private generateSecret(): string {
    return randomBytes(32).toString('hex');
  }

  private async hash(secret: string): Promise<string> {
    return bcrypt.hash(secret, 10);
  }

  /** Sépare `<id>.<secret>` ; renvoie null si la forme est invalide. */
  private parse(rawToken: string): { id: string; secret: string } | null {
    const separatorIndex = rawToken.indexOf('.');

    if (separatorIndex <= 0) {
      return null;
    }

    const id = rawToken.slice(0, separatorIndex);
    const secret = rawToken.slice(separatorIndex + 1);

    if (!id || !secret) {
      return null;
    }

    // L'id est un UUID : un lookup avec une valeur non-UUID ferait échouer la
    // requête Postgres (erreur 500). On rejette proprement en amont.
    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(id)) {
      return null;
    }

    return { id, secret };
  }

  /* --------------------------- Refresh tokens --------------------------- */

  async issueRefreshToken(
    userId: string,
    context?: { userAgent?: string | null; ipAddress?: string | null },
  ): Promise<IssuedToken> {
    const secret = this.generateSecret();
    const tokenHash = await this.hash(secret);
    const expiresAt = new Date(
      Date.now() + REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
    );

    const saved = await this.refreshTokens.save(
      this.refreshTokens.create({
        userId,
        tokenHash,
        expiresAt,
        userAgent: context?.userAgent ?? null,
        ipAddress: context?.ipAddress ?? null,
      }),
    );

    return { rawToken: `${saved.id}.${secret}`, entityId: saved.id };
  }

  /**
   * Vérifie un refresh token et renvoie son `userId` si valide (non expiré, non
   * révoqué). Renvoie null sinon — sans révéler la raison précise.
   */
  async verifyRefreshToken(rawToken: string): Promise<{
    userId: string;
    tokenId: string;
  } | null> {
    const parsed = this.parse(rawToken);

    if (!parsed) {
      return null;
    }

    const record = await this.refreshTokens.findOne({
      where: { id: parsed.id },
    });

    if (!record || record.revokedAt || record.expiresAt.getTime() < Date.now()) {
      return null;
    }

    const matches = await bcrypt.compare(parsed.secret, record.tokenHash);

    if (!matches) {
      return null;
    }

    return { userId: record.userId, tokenId: record.id };
  }

  async revokeRefreshTokenById(tokenId: string): Promise<void> {
    await this.refreshTokens.update({ id: tokenId }, { revokedAt: new Date() });
  }

  /** Révoque tous les refresh tokens actifs d'un utilisateur (logout-all, reset, suppression). */
  async revokeAllRefreshTokensForUser(userId: string): Promise<number> {
    const result = await this.refreshTokens
      .createQueryBuilder()
      .update(RefreshTokenEntity)
      .set({ revokedAt: new Date() })
      .where('userId = :userId', { userId })
      .andWhere('revokedAt IS NULL')
      .execute();

    return result.affected ?? 0;
  }

  /* ------------------------ Password reset tokens ----------------------- */

  async issuePasswordResetToken(userId: string): Promise<string> {
    const secret = this.generateSecret();
    const tokenHash = await this.hash(secret);
    const expiresAt = new Date(
      Date.now() + PASSWORD_RESET_TTL_MINUTES * 60 * 1000,
    );

    const saved = await this.passwordResetTokens.save(
      this.passwordResetTokens.create({ userId, tokenHash, expiresAt }),
    );

    return `${saved.id}.${secret}`;
  }

  async consumePasswordResetToken(
    rawToken: string,
  ): Promise<{ userId: string } | null> {
    const parsed = this.parse(rawToken);

    if (!parsed) {
      return null;
    }

    const record = await this.passwordResetTokens.findOne({
      where: { id: parsed.id },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      return null;
    }

    const matches = await bcrypt.compare(parsed.secret, record.tokenHash);

    if (!matches) {
      return null;
    }

    record.usedAt = new Date();
    await this.passwordResetTokens.save(record);

    return { userId: record.userId };
  }

  /* --------------------- Email verification tokens ---------------------- */

  async issueEmailVerificationToken(userId: string): Promise<string> {
    const secret = this.generateSecret();
    const tokenHash = await this.hash(secret);
    const expiresAt = new Date(
      Date.now() + EMAIL_VERIFICATION_TTL_HOURS * 60 * 60 * 1000,
    );

    const saved = await this.emailVerificationTokens.save(
      this.emailVerificationTokens.create({ userId, tokenHash, expiresAt }),
    );

    return `${saved.id}.${secret}`;
  }

  async consumeEmailVerificationToken(
    rawToken: string,
  ): Promise<{ userId: string } | null> {
    const parsed = this.parse(rawToken);

    if (!parsed) {
      return null;
    }

    const record = await this.emailVerificationTokens.findOne({
      where: { id: parsed.id },
    });

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      return null;
    }

    const matches = await bcrypt.compare(parsed.secret, record.tokenHash);

    if (!matches) {
      return null;
    }

    record.usedAt = new Date();
    await this.emailVerificationTokens.save(record);

    return { userId: record.userId };
  }

  /** Compte les tokens de vérification récents (garde-fou anti-spam sur le resend). */
  async countRecentEmailVerificationTokens(
    userId: string,
    withinMinutes: number,
  ): Promise<number> {
    const since = new Date(Date.now() - withinMinutes * 60 * 1000);

    return this.emailVerificationTokens
      .createQueryBuilder('t')
      .where('t.userId = :userId', { userId })
      .andWhere('t.createdAt > :since', { since })
      .getCount();
  }
}
