import { ForbiddenException } from '@nestjs/common';
import { UsersService } from './users.service';
import {
  UserAccountStatus,
  UserRole,
} from '../../database/entities/users.entity';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';

/**
 * Audit global des autorisations (PHASE 90-A, point 9/10).
 *
 * Verrouille les garanties d'isolation inter-utilisateurs du module Users :
 * lecture croisée refusée, actions admin refusées aux non-admins, et surtout
 * absence d'escalade de privilège via `PATCH /users/:id`.
 */
describe('UsersService — autorisations', () => {
  function actor(id: string, role: UserRole = UserRole.SENDER): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function buildService(user?: Record<string, unknown>) {
    const usersRepository = {
      findOne: jest.fn().mockResolvedValue(user ?? null),
      find: jest.fn().mockResolvedValue([]),
      save: jest.fn().mockImplementation(async (e) => e),
    };
    const noop = {} as never;

    const service = new UsersService(
      usersRepository as never,
      noop, // reviewsRepository
      noop, // refreshTokensRepository
      noop, // auditLogsService
      noop, // emailsService
    );

    return { service, usersRepository };
  }

  it('refuse à un non-admin de lister les utilisateurs', async () => {
    const { service } = buildService();

    await expect(service.findAll(actor('u1'))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('refuse à un utilisateur de lire le compte d’un autre', async () => {
    const { service } = buildService();

    await expect(
      service.findOne('other-user', actor('u1')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse à un non-admin de modérer un compte', async () => {
    const { service } = buildService();

    await expect(
      service.moderateUser(
        'other-user',
        { status: UserAccountStatus.SUSPENDED } as never,
        actor('u1'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('empêche l’escalade de privilège via la mise à jour de son propre compte', async () => {
    const stored = {
      id: 'u1',
      role: UserRole.SENDER,
      isKycVerified: false,
      trustScore: 0,
      isEmailVerified: false,
      firstName: 'Old',
      email: 'u1@example.com',
    };
    const { service, usersRepository } = buildService(stored);

    await service.update(
      'u1',
      {
        role: UserRole.ADMIN,
        isKycVerified: true,
        trustScore: 999,
        isEmailVerified: true,
        email: 'hacker@evil.com',
        firstName: 'New',
      } as never,
      actor('u1'),
    );

    const savedArg = usersRepository.save.mock.calls[0][0];
    // Les champs sensibles sont ignorés pour un non-admin…
    expect(savedArg.role).toBe(UserRole.SENDER);
    expect(savedArg.isKycVerified).toBe(false);
    expect(savedArg.trustScore).toBe(0);
    expect(savedArg.isEmailVerified).toBe(false);
    expect(savedArg.email).toBe('u1@example.com');
    // …mais les champs légitimes sont bien appliqués.
    expect(savedArg.firstName).toBe('New');
  });
});
