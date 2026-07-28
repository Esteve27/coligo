import { ForbiddenException } from '@nestjs/common';
import { NotificationsService } from './notifications.service';
import { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UserAccountStatus } from '../../database/entities/users.entity';

/**
 * Audit global des autorisations (PHASE 90-A, point 9/10) — module Notifications.
 */
describe('NotificationsService — autorisations', () => {
  function actor(id: string, role: 'user' | 'admin' = 'user'): AuthenticatedUser {
    return {
      id,
      email: `${id}@example.com`,
      role,
      accountStatus: UserAccountStatus.ACTIVE,
    };
  }

  function buildService(notification?: Record<string, unknown>) {
    const notificationsRepository = {
      findOne: jest.fn().mockResolvedValue(notification ?? null),
    };
    const usersRepository = { findOne: jest.fn() };

    const service = new NotificationsService(
      notificationsRepository as never,
      usersRepository as never,
    );

    return { service };
  }

  it('refuse à un non-admin de créer une notification pour autrui', async () => {
    const { service } = buildService();

    await expect(
      service.create(
        { userId: 'victim', title: 't', message: 'm' } as never,
        actor('attacker'),
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('refuse la lecture d’une notification appartenant à un autre utilisateur', async () => {
    const { service } = buildService({
      id: 'notif-1',
      userId: 'owner',
      status: 'unread',
    });

    await expect(
      service.findOne('notif-1', actor('intruder')),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
