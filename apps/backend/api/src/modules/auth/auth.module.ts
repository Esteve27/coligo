import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JWT_ACCESS_SECRET } from '../../common/constants/jwt.constants';
import { EmailVerificationTokenEntity } from '../../database/entities/email-verification-tokens.entity';
import { PasswordResetTokenEntity } from '../../database/entities/password-reset-tokens.entity';
import { RefreshTokenEntity } from '../../database/entities/refresh-tokens.entity';
import { UserEntity } from '../../database/entities/users.entity';
import { EmailsModule } from '../emails/emails.module';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { TokensService } from './tokens.service';

@Module({
  imports: [
    UsersModule,
    EmailsModule,
    TypeOrmModule.forFeature([
      UserEntity,
      RefreshTokenEntity,
      PasswordResetTokenEntity,
      EmailVerificationTokenEntity,
    ]),
    JwtModule.register({
      secret: JWT_ACCESS_SECRET,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, TokensService],
  exports: [AuthService, JwtAuthGuard, TokensService],
})
export class AuthModule {}
