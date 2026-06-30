import { Controller, Get, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import {
  AdminActivityResponseDto,
  AdminRevenueResponseDto,
  AdminStatsResponseDto,
} from './dto/admin-dashboard-response.dto';
import { AdminService } from './admin.service';

@ApiTags('Admin Dashboard')
@ApiBearerAuth('JWT-auth')
@Controller('admin')
@UseGuards(JwtAuthGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('stats')
  @ApiOperation({
    summary: 'Statistiques globales du dashboard admin',
    description:
      'Retourne les statistiques principales : utilisateurs, bookings, paiements, payouts, litiges, KYC et reviews.',
  })
  @ApiOkResponse({
    description: 'Statistiques globales récupérées avec succès.',
    type: AdminStatsResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token JWT manquant ou invalide.',
  })
  @ApiBadRequestResponse({
    description: 'Utilisateur non administrateur.',
  })
  getStats(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getStats(user);
  }

  @Get('revenue')
  @ApiOperation({
    summary: 'Résumé financier du dashboard admin',
    description:
      'Retourne les revenus bruts, frais plateforme, payouts payés et payouts en attente.',
  })
  @ApiOkResponse({
    description: 'Résumé financier récupéré avec succès.',
    type: AdminRevenueResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token JWT manquant ou invalide.',
  })
  @ApiBadRequestResponse({
    description: 'Utilisateur non administrateur.',
  })
  getRevenue(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getRevenue(user);
  }

  @Get('activity')
  @ApiOperation({
    summary: 'Activité récente du dashboard admin',
    description:
      'Retourne les derniers bookings, paiements, payouts, litiges, KYC et reviews.',
  })
  @ApiOkResponse({
    description: 'Activité récente récupérée avec succès.',
    type: AdminActivityResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Token JWT manquant ou invalide.',
  })
  @ApiBadRequestResponse({
    description: 'Utilisateur non administrateur.',
  })
  getActivity(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getActivity(user);
  }

  @Get('risk-center')
  @ApiOperation({
    summary: 'Centre de risques utilisateurs',
    description:
      'Analyse les utilisateurs selon leur statut, confiance, litiges, messages signalés, remboursements et actions d’audit.',
  })
  @ApiUnauthorizedResponse({
    description: 'Token JWT manquant ou invalide.',
  })
  @ApiBadRequestResponse({
    description: 'Utilisateur non administrateur.',
  })
  getRiskCenter(@CurrentUser() user: AuthenticatedUser) {
    return this.adminService.getRiskCenter(user);
  }
}