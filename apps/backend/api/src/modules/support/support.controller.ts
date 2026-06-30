import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { CreateSupportTicketMessageDto } from './dto/create-support-ticket-message.dto';
import { CreateSupportTicketDto } from './dto/create-support-ticket.dto';
import { UpdateSupportTicketStatusDto } from './dto/update-support-ticket-status.dto';
import { SupportService } from './support.service';

@Controller('support-tickets')
@UseGuards(JwtAuthGuard)
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  @Get()
  status() {
    return {
      module: 'support-tickets',
      status: 'ready',
    };
  }

  @Post()
  createTicket(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateSupportTicketDto,
  ) {
    return this.supportService.createTicket(dto, user);
  }

  @Get('me')
  findMyTickets(@CurrentUser() user: AuthenticatedUser) {
    return this.supportService.findMyTickets(user);
  }

  @Get('admin/stats')
  getStatsForAdmin(@CurrentUser() user: AuthenticatedUser) {
    return this.supportService.getStatsForAdmin(user);
  }

  @Get('admin/all')
  findAllForAdmin(@CurrentUser() user: AuthenticatedUser) {
    return this.supportService.findAllForAdmin(user);
  }

  @Patch('admin/:id/status')
  updateTicketStatus(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateSupportTicketStatusDto,
  ) {
    return this.supportService.updateTicketStatus(id, dto, user);
  }

  @Post('admin/:id/messages')
  replyAsAdmin(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateSupportTicketMessageDto,
  ) {
    return this.supportService.replyToTicket(id, dto, user);
  }

  @Get(':id')
  findOne(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.supportService.findOne(id, user);
  }

  @Post(':id/messages')
  replyToTicket(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CreateSupportTicketMessageDto,
  ) {
    return this.supportService.replyToTicket(id, dto, user);
  }
}