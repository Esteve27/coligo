import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { UserRole } from '../../database/entities/users.entity';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import {
  RegisterDto,
  type PublicRegistrationRole,
} from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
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

    const { passwordHash: _, ...safeUser } = user;

    return {
      user: safeUser,
      accessToken: this.signToken(user.id, user.email, user.role),
    };
  }

  async login(dto: LoginDto) {
    const user = await this.usersService.findByEmailWithPassword(
      dto.email.toLowerCase(),
    );

    if (!user) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!isPasswordValid) {
      throw new UnauthorizedException('Identifiants invalides');
    }

    const { passwordHash: _, ...safeUser } = user;

    return {
      user: safeUser,
      accessToken: this.signToken(user.id, user.email, user.role),
    };
  }

  /**
   * Dernier rempart contre l'escalade de privilèges : seuls `sender` et
   * `traveler` peuvent sortir d'ici. Le DTO rejette déjà toute autre valeur
   * (400) ; cette conversion garantit qu'aucun `admin` ne peut être créé par
   * l'inscription publique même si la validation venait à être contournée.
   */
  private resolveRegistrationRole(role?: PublicRegistrationRole): UserRole {
    return role === UserRole.TRAVELER ? UserRole.TRAVELER : UserRole.SENDER;
  }

  private signToken(userId: string, email: string, role: string) {
    return this.jwtService.sign({
      sub: userId,
      email,
      role,
    });
  }
}