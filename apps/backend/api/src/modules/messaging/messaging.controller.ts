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
import { CreateMessageDto } from './dto/create-message.dto';
import { ReportMessageDto } from './dto/report-message.dto';
import { MessagingService } from './messaging.service';

@Controller('messaging')
@UseGuards(JwtAuthGuard)
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  @Get()
  status() {
    return {
      module: 'messaging',
      status: 'ready',
    };
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: AuthenticatedUser) {
    return this.messagingService.getUnreadCount(user);
  }

  @Get('reports')
  findReportedMessages(@CurrentUser() user: AuthenticatedUser) {
    return this.messagingService.findReportedMessages(user);
  }

  @Get('conversations')
  findMyConversations(@CurrentUser() user: AuthenticatedUser) {
    return this.messagingService.findMyConversations(user);
  }

  @Get('bookings/:bookingId/messages')
  findBookingMessages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
  ) {
    return this.messagingService.findBookingMessages(bookingId, user);
  }

  @Post('bookings/:bookingId/analyze-conversation')
  analyzeBookingConversation(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
  ) {
    return this.messagingService.analyzeBookingConversationWithAi(
      bookingId,
      user,
    );
  }

  @Post('bookings/:bookingId/messages')
  sendBookingMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('bookingId') bookingId: string,
    @Body() dto: CreateMessageDto,
  ) {
    return this.messagingService.sendBookingMessage(bookingId, dto, user);
  }

  @Patch('messages/:id/read')
  markMessageAsRead(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.messagingService.markMessageAsRead(id, user);
  }

  @Patch('messages/:id/report')
  reportMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.messagingService.reportMessage(id, dto, user);
  }

  @Patch('messages/:id/analyze')
  analyzeMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.messagingService.analyzeMessageWithAi(id, user);
  }

  @Patch('messages/:id/archive')
  archiveMessage(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.messagingService.archiveMessage(id, dto, user);
  }

  @Patch('messages/:id/resolve-report')
  resolveMessageReport(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: ReportMessageDto,
  ) {
    return this.messagingService.resolveMessageReport(id, dto, user);
  }
}