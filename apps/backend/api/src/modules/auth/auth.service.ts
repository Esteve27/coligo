import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import {
  UserAccountStatus,
  UserEntity,
  UserRole,
} from '../../database/entities/users.entity';
import { EmailLogType } from '../../database/entities/email-logs.entity';
import { EmailsService } from '../emails/emails.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import {
  RegisterDto,
  type PublicRegistrationRole,
} from './dto/register.dto';
import { TokensService } from './tokens.service';

type RequestContext = {
  userAgent?: string | null;
  ipAddress?: string | null;
};

/** Réponse générique du flux « mot de passe oublié » : jamais d'énumération. */
const GENERIC_FORGOT_PASSWORD_RESPONSE = {
  message:
    'Si un compte existe pour cette adresse, un email de réinitialisation a été envoyé.',
};

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
    private readonly tokensService: TokensService,
    private readonly emailsService: EmailsService,

    @InjectRepository(UserEntity)
    private readonly usersRepository: Repository<UserEntity>,
  ) {}

  private webAppUrl(): string {
    return (
      process.env.PUBLIC_WEB_APP_URL?.trim() ||
      process.env.STRIPE_WEB_APP_URL?.trim() ||
      'http://localhost:3000'
    );
  }

  private async buildSession(user: UserEntity, context?: RequestContext) {
    const { passwordHash: _passwordHash, ...safeUser } = user;
    const { rawToken } = await this.tokensService.issueRefreshToken(
      user.id,
      context,
    );

    return {
      user: safeUser,
      accessToken: this.signToken(user.id, user.email, user.role),
      // Champ additif : les clients existants qui ne lisent que `accessToken`
      // ne sont pas impactés.
      refreshToken: rawToken,
    };
  }

  private resolveRegistrationRole(role?: PublicRegistrationRole): UserRole {
    return role === UserRole.TRAVELER ? UserRole.TRAVELER : UserRole.SENDER;
  }

  async register(dto: RegisterDto, context?: RequestContext) {
    const existingUser = await this.usersService.findByEmail(
      dto.email.toLowerCase(),
    );

    if (existingUser) {
      throw new ConflictException('Cet email est déjà utilisé');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const user = await this.usersService.create({
      firstName: dto.firstName,
      lastName: dto.lastName,
      email: dto.email.toLowerCase(),
      phone: dto.phone,
      passwordHash,
      role: this.resolveRegistrationRole(dto.role),
      country: dto.country ?? 'Canada',
      city: dto.city ?? 'Quebec',
    });

    // Vérification email « soft » : un token est créé et envoyé, mais le login
    // n'est PAS bloqué tant que l'email n'est pas vérifié (voir phase-55).
    await this.sendEmailVerification(user).catch(() => undefined);

    return this.buildSession(user, context);
  }

  async login(dto: LoginDto, context?: RequestContext) {
    const user = await this.usersService.findByEmailWithPassword(
      dto.email.toLowerCase(),
    );

    if (!user) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (user.deletedAt) {
      // Même message qu'un mauvais identifiant : pas de fuite sur l'état du compte.
      throw new UnauthorizedException('Identifiants invalides');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    return this.buildSession(user, context);
  }

  /* ----------------------------- Refresh ------------------------------- */

  async refresh(rawRefreshToken: string, context?: RequestContext) {
    const verified = await this.tokensService.verifyRefreshToken(
      rawRefreshToken,
    );

    if (!verified) {
      throw new UnauthorizedException('Refresh token invalide ou expiré');
    }

    const user = await this.usersRepository.findOne({
      where: { id: verified.userId },
    });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('Compte introuvable ou désactivé');
    }

    // Rotation : on révoque l'ancien token et on en émet un nouveau.
    await this.tokensService.revokeRefreshTokenById(verified.tokenId);
    const { rawToken } = await this.tokensService.issueRefreshToken(
      user.id,
      context,
    );

    return {
      accessToken: this.signToken(user.id, user.email, user.role),
      refreshToken: rawToken,
    };
  }

  async logout(rawRefreshToken: string) {
    const verified = await this.tokensService.verifyRefreshToken(
      rawRefreshToken,
    );

    if (verified) {
      await this.tokensService.revokeRefreshTokenById(verified.tokenId);
    }

    // Réponse idempotente : un token déjà invalide renvoie quand même un succès.
    return { success: true };
  }

  async logoutAll(userId: string) {
    const revoked =
      await this.tokensService.revokeAllRefreshTokensForUser(userId);

    return { success: true, revoked };
  }

  /* ------------------------- Password reset ---------------------------- */

  async forgotPassword(email: string) {
    const user = await this.usersService.findByEmail(email.toLowerCase());

    // Anti-énumération : réponse générique quel que soit l'état du compte.
    if (!user || user.deletedAt) {
      return GENERIC_FORGOT_PASSWORD_RESPONSE;
    }

    const rawToken =
      await this.tokensService.issuePasswordResetToken(user.id);
    const link = `${this.webAppUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;

    await this.emailsService
      .sendEmail({
        type: EmailLogType.SYSTEM,
        to: user.email,
        toUserId: user.id,
        subject: 'ColiTrip — Réinitialisation de votre mot de passe',
        text: `Bonjour,\n\nPour réinitialiser votre mot de passe ColiTrip, ouvrez ce lien (valide 45 minutes) :\n${link}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet email.\n\nColiTrip`,
      })
      .catch(() => undefined);

    return GENERIC_FORGOT_PASSWORD_RESPONSE;
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const consumed =
      await this.tokensService.consumePasswordResetToken(rawToken);

    if (!consumed) {
      throw new BadRequestException(
        'Lien de réinitialisation invalide ou expiré. Demandez-en un nouveau.',
      );
    }

    const user = await this.usersRepository.findOne({
      where: { id: consumed.userId },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException('Compte introuvable ou désactivé.');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await this.usersRepository.save(user);

    // Sécurité : un reset invalide toutes les sessions existantes.
    await this.tokensService.revokeAllRefreshTokensForUser(user.id);

    return {
      success: true,
      message: 'Mot de passe mis à jour. Veuillez vous reconnecter.',
    };
  }

  /* ----------------------- Email verification -------------------------- */

  private async sendEmailVerification(user: UserEntity) {
    const rawToken = await this.tokensService.issueEmailVerificationToken(
      user.id,
    );
    const link = `${this.webAppUrl()}/verify-email?token=${encodeURIComponent(rawToken)}`;

    await this.emailsService.sendEmail({
      type: EmailLogType.SYSTEM,
      to: user.email,
      toUserId: user.id,
      subject: 'ColiTrip — Vérifiez votre adresse email',
      text: `Bonjour ${user.firstName},\n\nConfirmez votre adresse email ColiTrip en ouvrant ce lien (valide 48 heures) :\n${link}\n\nColiTrip`,
    });
  }

  async verifyEmail(rawToken: string) {
    const consumed =
      await this.tokensService.consumeEmailVerificationToken(rawToken);

    if (!consumed) {
      throw new BadRequestException(
        'Lien de vérification invalide ou expiré. Demandez-en un nouveau.',
      );
    }

    const user = await this.usersRepository.findOne({
      where: { id: consumed.userId },
    });

    if (!user || user.deletedAt) {
      throw new BadRequestException('Compte introuvable ou désactivé.');
    }

    if (!user.emailVerifiedAt) {
      user.emailVerifiedAt = new Date();
      user.isEmailVerified = true;
      await this.usersRepository.save(user);
    }

    return { success: true, message: 'Adresse email vérifiée.' };
  }

  async resendVerificationEmail(userId: string) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user || user.deletedAt) {
      throw new UnauthorizedException('Compte introuvable ou désactivé.');
    }

    if (user.emailVerifiedAt) {
      return { success: true, message: 'Adresse email déjà vérifiée.' };
    }

    // Garde-fou anti-spam : 3 renvois maximum sur 15 minutes.
    const recent =
      await this.tokensService.countRecentEmailVerificationTokens(user.id, 15);

    if (recent >= 3) {
      throw new BadRequestException(
        'Trop de demandes. Réessayez dans quelques minutes.',
      );
    }

    await this.sendEmailVerification(user);

    return {
      success: true,
      message: 'Email de vérification renvoyé.',
    };
  }

  private signToken(userId: string, email: string, role: string) {
    return this.jwtService.sign({
      sub: userId,
      email,
      role,
    });
  }

  /** Exposé pour la suppression de compte (UsersService en a besoin). */
  async revokeAllSessions(userId: string) {
    return this.tokensService.revokeAllRefreshTokensForUser(userId);
  }

  /** Réexport pour compat éventuelle. */
  get accountStatusValues() {
    return UserAccountStatus;
  }
}
