import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../database/entities/support-tickets.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  AuthenticatedUser,
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';
import { SupportService } from '../support/support.service';
import {
  AiService,
  ColigoConversationMessage,
  ColigoSupportChatInput,
  ColigoSupportChatMessage,
} from './ai.service';
import { AiSupportContextService } from './ai-support-context.service';

type ModerationTestBody = {
  content?: string;
  conversation?: ColigoConversationMessage[];
};

type SupportChatBody = {
  message?: string;
  conversation?: ColigoSupportChatMessage[];
  context?: Record<string, unknown> & {
    page?: string;
    url?: string;
    title?: string;
    routeGroup?: string;
    bookingId?: string;
    parcelId?: string;
    tripId?: string;
    paymentId?: string;
    disputeId?: string;
  };
};

type CreatedSupportTicketResponse = {
  id: string;
  status: string;
  category: string;
  priority: string;
  subject: string;
};

@Controller('ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly aiSupportContextService: AiSupportContextService,
    private readonly supportService: SupportService,
  ) {}

  @Get()
  status() {
    return this.aiService.list();
  }

  @Post('moderation-test')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  moderationTest(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: ModerationTestBody,
  ) {
    if (user.role !== 'admin') {
      throw new BadRequestException(
        'Seul un administrateur peut tester l’analyse IA.',
      );
    }

    const content = body.content?.trim();

    if (!content) {
      throw new BadRequestException('Le champ content est obligatoire.');
    }

    return this.aiService.analyzeConversationModeration({
      latestMessage: content,
      conversation:
        body.conversation && body.conversation.length > 0
          ? body.conversation
          : [
              {
                senderId: user.id,
                senderRole: user.role,
                senderLabel: 'Admin test',
                content,
                createdAt: new Date().toISOString(),
              },
            ],
      context: {
        source: 'swagger_moderation_test',
        senderId: user.id,
      },
    });
  }

  @Post('support-chat')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  async supportChat(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: SupportChatBody,
  ) {
    const message = body.message?.trim();

    if (!message) {
      throw new BadRequestException('Le champ message est obligatoire.');
    }

    const backendContext = await this.aiSupportContextService.buildForUser(user);

    const enrichedContext = {
      ...(body.context ?? {}),
      backendContext,
    } as ColigoSupportChatInput['context'];

    const supportResponse = await this.aiService.chatWithSupportAgent({
      userId: user.id,
      userRole: user.role,
      userEmail: user.email,
      message,
      conversation: body.conversation ?? [],
      context: enrichedContext,
    });

    let finalReply = supportResponse.reply;
    let createdSupportTicket: CreatedSupportTicketResponse | null = null;

    try {
      const ticketDecision = await this.aiService.analyzeSupportTicketNeed({
        userId: user.id,
        userRole: user.role,
        userEmail: user.email,
        message,
        assistantReply: supportResponse.reply,
        conversation: body.conversation ?? [],
        context: enrichedContext,
      });

      const shouldCreateTicket =
        ticketDecision.shouldCreateTicket &&
        ticketDecision.confidence >= 0.72 &&
        Boolean(ticketDecision.subject.trim()) &&
        Boolean(ticketDecision.description.trim());

      if (shouldCreateTicket) {
        const ticket = await this.supportService.createTicket(
          {
            category: ticketDecision.category as SupportTicketCategory,
            priority: ticketDecision.priority as SupportTicketPriority,
            subject: ticketDecision.subject,
            description: ticketDecision.description,
            relatedBookingId: body.context?.bookingId,
            relatedParcelId: body.context?.parcelId,
            relatedTripId: body.context?.tripId,
            relatedPaymentId: body.context?.paymentId,
            relatedDisputeId: body.context?.disputeId,
          },
          user,
        );

        createdSupportTicket = {
          id: ticket.id,
          status: ticket.status,
          category: ticket.category,
          priority: ticket.priority,
          subject: ticket.subject,
        };

        finalReply = this.buildSupportTicketCreatedReply({
          ticketId: ticket.id,
          subject: ticket.subject,
          priority: ticket.priority,
          userFacingMessage: ticketDecision.userFacingMessage,
        });
      }
    } catch {
      createdSupportTicket = null;
      finalReply = supportResponse.reply;
    }

    return {
      ...supportResponse,
      reply: finalReply,
      supportTicket: createdSupportTicket,
    };
  }

  private buildSupportTicketCreatedReply(input: {
    ticketId: string;
    subject: string;
    priority: string;
    userFacingMessage?: string;
  }) {
    const intro =
      input.userFacingMessage?.trim() ||
      'J’ai bien compris votre situation. Elle nécessite une vérification par l’équipe support ColiGo.';

    return [
      intro,
      '',
      'J’ai créé automatiquement une demande support pour vous. Un membre de l’équipe ColiGo pourra examiner votre dossier et vous répondre dans votre espace Support.',
      '',
      `Sujet : ${input.subject}`,
      `Priorité : ${this.getPriorityLabel(input.priority)}`,
      `Référence du ticket : ${input.ticketId}`,
      '',
      'Vous pourrez suivre ce ticket depuis la page Support ou depuis vos notifications.',
    ].join('\n');
  }

  private getPriorityLabel(priority: string) {
    const labels: Record<string, string> = {
      low: 'Faible',
      normal: 'Normale',
      high: 'Élevée',
      urgent: 'Urgente',
    };

    return labels[priority] ?? priority;
  }
}