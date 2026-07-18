import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { JWT_ACCESS_SECRET } from '../../../common/constants/jwt.constants';
import {
  UserAccountStatus,
  UserEntity,
} from '../../../database/entities/users.entity';

export type AuthenticatedUser = {
  id: string;
  email: string;
  role: string;
  accountStatus: UserAccountStatus;
  restrictedUntil?: string;
  trustScore?: number;
  trustLevel?: string;
  isKycVerified?: boolean;
};

type JwtPayload = {
  sub?: string;
  email?: string;
  role?: string;
};

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private readonly jwtService = new JwtService({
    secret: JWT_ACCESS_SECRET,
  });

  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const authorization = request.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token manquant');
    }

    const token = authorization.replace('Bearer ', '').trim();

    if (!token) {
      throw new UnauthorizedException('Token manquant');
    }

    const payload = await this.verifyToken(token);
    const user = await this.findAuthenticatedUser(payload);

    await this.reactivateExpiredRestrictionIfNeeded(user);

    request.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      accountStatus: user.accountStatus ?? UserAccountStatus.ACTIVE,
      restrictedUntil: user.restrictedUntil?.toISOString(),
      trustScore: user.trustScore,
      trustLevel: user.trustLevel,
      isKycVerified: user.isKycVerified,
    };

    return true;
  }

  private async verifyToken(token: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Token invalide ou expiré');
    }
  }

  private async findAuthenticatedUser(payload: JwtPayload) {
    if (!payload.sub) {
      throw new UnauthorizedException('Token invalide');
    }

    const user = await this.dataSource.getRepository(UserEntity).findOne({
      where: {
        id: payload.sub,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Utilisateur introuvable');
    }

    if (user.deletedAt) {
      throw new UnauthorizedException('Ce compte a été supprimé');
    }

    return user;
  }

  private async reactivateExpiredRestrictionIfNeeded(user: UserEntity) {
    if (
      ![
        UserAccountStatus.RESTRICTED,
        UserAccountStatus.SUSPENDED,
      ].includes(user.accountStatus)
    ) {
      return;
    }

    if (!user.restrictedUntil) {
      return;
    }

    const now = new Date();
    const restrictionEnd = new Date(user.restrictedUntil);

    if (Number.isNaN(restrictionEnd.getTime())) {
      return;
    }

    if (restrictionEnd > now) {
      return;
    }

    user.accountStatus = UserAccountStatus.ACTIVE;
    user.accountRestrictionReason = undefined;
    user.restrictedUntil = undefined;

    await this.dataSource.getRepository(UserEntity).save(user);
  }
}