import { ForbiddenException, Controller, Get, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { EmailsService } from './emails.service';

@Controller('emails')
@UseGuards(JwtAuthGuard)
export class EmailsController {
  constructor(private readonly emailsService: EmailsService) {}

  @Get('admin/stats')
  getStatsForAdmin(@CurrentUser() user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.emailsService.getStatsForAdmin(user);
  }

  @Get('admin/logs')
  findAllForAdmin(@CurrentUser() user: AuthenticatedUser) {
    this.validateAdmin(user);

    return this.emailsService.findAllForAdmin(user);
  }

  private validateAdmin(user: AuthenticatedUser) {
    if (user.role !== 'admin') {
      throw new ForbiddenException(
        'Seul un administrateur peut consulter les emails.',
      );
    }
  }
}