import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import OpenAI from 'openai';

export type ColigoAiRiskLevel = 'low' | 'medium' | 'high' | 'critical';

export type ColigoAiRecommendedAction =
  | 'allow'
  | 'watch'
  | 'warn'
  | 'report'
  | 'hide'
  | 'restrict'
  | 'suspend'
  | 'ban';

export type MessageAiRiskLevel = ColigoAiRiskLevel;
export type MessageAiRecommendation = ColigoAiRecommendedAction;

export type MessageAiModerationResult = {
  flagged: boolean;
  riskLevel: MessageAiRiskLevel;
  riskScore: number;
  riskTypes: string[];
  recommendation: MessageAiRecommendation;
  title: string;
  reason: string;
  matchedSignals: string[];
  confidence: number;
};

export type ColigoConversationMessage = {
  id?: string;
  senderId?: string;
  senderRole?: string;
  senderLabel?: string;
  content: string;
  createdAt?: string;
};

export type ColigoModerationContext = {
  bookingId?: string;
  senderId?: string;
  recipientId?: string;
  source?: string;
};

export type ColigoOpenAiModerationInput = {
  latestMessage: string;
  conversation: ColigoConversationMessage[];
  context?: ColigoModerationContext;
};

export type ColigoOpenAiModerationResult = {
  provider: 'openai';
  model: string;
  flagged: boolean;
  latestMessageFlagged: boolean;
  latestMessageReason: string;
  riskLevel: ColigoAiRiskLevel;
  riskScore: number;
  detectedIntents: string[];
  summary: string;
  evidence: string[];
  recommendedAction: ColigoAiRecommendedAction;
  userFacingWarning: string;
  adminReason: string;
  confidence: number;
  shouldNotifyAdmin: boolean;
  shouldAutoRestrict: boolean;
};

export type ColigoSupportChatMessage = {
  role: 'user' | 'assistant';
  content: string;
};

export type ColigoSupportChatContext = {
  page?: string;
  url?: string;
  title?: string;
  routeGroup?: string;
  bookingId?: string;
  parcelId?: string;
  tripId?: string;
  paymentId?: string;
  disputeId?: string;
  visibleTextSummary?: string;
  visibleButtons?: string[];
  visibleHeadings?: string[];
  detectedIds?: string[];
  backendContext?: unknown;
};

export type ColigoSupportChatInput = {
  userId: string;
  userRole?: string;
  userEmail?: string;
  message: string;
  conversation?: ColigoSupportChatMessage[];
  context?: ColigoSupportChatContext;
};

export type ColigoSupportChatResponse = {
  provider: 'openai';
  model: string;
  reply: string;
  createdAt: string;
};

export type ColigoSupportTicketCategory =
  | 'booking'
  | 'payment'
  | 'dispute'
  | 'parcel'
  | 'trip'
  | 'account'
  | 'technical'
  | 'other';

export type ColigoSupportTicketPriority =
  | 'low'
  | 'normal'
  | 'high'
  | 'urgent';

export type ColigoSupportTicketDecisionInput = {
  userId: string;
  userRole?: string;
  userEmail?: string;
  message: string;
  assistantReply?: string;
  conversation?: ColigoSupportChatMessage[];
  context?: ColigoSupportChatContext;
};

export type ColigoSupportTicketDecision = {
  provider: 'openai';
  model: string;
  shouldCreateTicket: boolean;
  category: ColigoSupportTicketCategory;
  priority: ColigoSupportTicketPriority;
  subject: string;
  description: string;
  reason: string;
  confidence: number;
  missingInformation: string[];
  userFacingMessage: string;
};

type RawOpenAiModerationResult = Omit<
  ColigoOpenAiModerationResult,
  'provider' | 'model'
>;

type RawSupportTicketDecision = Omit<
  ColigoSupportTicketDecision,
  'provider' | 'model'
>;

type LocalAnalyzeMessageInput = {
  content: string;
  bookingId?: string;
  senderId?: string;
  recipientId?: string;
};

type LocalRiskRule = {
  type: string;
  label: string;
  score: number;
  terms?: string[];
  regexes?: RegExp[];
};

@Injectable()
export class AiService {
  private readonly openai: OpenAI | null;
  private readonly defaultModel: string;
  private readonly moderationModel: string;
  private readonly supportModel: string;

  constructor() {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    const timeout = Number(process.env.OPENAI_REQUEST_TIMEOUT_MS ?? 30000);

    this.defaultModel = process.env.OPENAI_MODEL?.trim() || 'gpt-4.1-mini';
    this.moderationModel =
      process.env.OPENAI_MODERATION_MODEL?.trim() || this.defaultModel;
    this.supportModel =
      process.env.OPENAI_SUPPORT_MODEL?.trim() || this.defaultModel;

    this.openai = apiKey
      ? new OpenAI({
          apiKey,
          timeout,
        })
      : null;
  }

  list() {
    return {
      module: 'ai',
      status: this.openai ? 'ready' : 'missing_openai_api_key',
      provider: 'openai',
      defaultModel: this.defaultModel,
      moderationModel: this.moderationModel,
      supportModel: this.supportModel,
    };
  }

  isConfigured() {
    return Boolean(this.openai);
  }

  async chatWithSupportAgent(
    input: ColigoSupportChatInput,
  ): Promise<ColigoSupportChatResponse> {
    if (!this.openai) {
      throw new BadRequestException(
        'OPENAI_API_KEY est manquant dans le fichier .env du backend.',
      );
    }

    const message = input.message.trim();

    if (!message) {
      throw new BadRequestException('Le message ne peut pas être vide.');
    }

    const history = (input.conversation ?? [])
      .filter((item) => item.content?.trim())
      .slice(-16)
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 2500),
      }));

    const response = await this.openai.chat.completions.create({
      model: this.supportModel,
      temperature: 0.55,
      messages: [
        {
          role: 'system',
          content: this.buildSupportSystemPrompt(),
        },
        {
          role: 'user',
          content: JSON.stringify(
            {
              product: 'ColiTrip',
              task: 'support_chat',
              user: {
                id: input.userId,
                role: input.userRole,
                email: input.userEmail,
              },
              context: input.context ?? {},
              conversationHistory: history,
              latestMessage: message,
            },
            null,
            2,
          ),
        },
      ],
    });

    const reply = response.choices[0]?.message?.content?.trim();

    if (!reply) {
      throw new InternalServerErrorException(
        'OpenAI n’a retourné aucune réponse support.',
      );
    }

    return {
      provider: 'openai',
      model: response.model,
      reply,
      createdAt: new Date().toISOString(),
    };
  }

  async analyzeSupportTicketNeed(
    input: ColigoSupportTicketDecisionInput,
  ): Promise<ColigoSupportTicketDecision> {
    if (!this.openai) {
      throw new BadRequestException(
        'OPENAI_API_KEY est manquant dans le fichier .env du backend.',
      );
    }

    const message = input.message.trim();

    if (!message) {
      return this.buildNoTicketDecision(
        'Message vide : aucun ticket support nécessaire.',
        this.supportModel,
      );
    }

    const history = (input.conversation ?? [])
      .filter((item) => item.content?.trim())
      .slice(-18)
      .map((item) => ({
        role: item.role,
        content: item.content.slice(0, 2500),
      }));

    const response = await this.openai.chat.completions.create({
      model: this.supportModel,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: this.buildSupportTicketDecisionSystemPrompt(),
        },
        {
          role: 'user',
          content: JSON.stringify(
            {
              product: 'ColiTrip',
              task: 'support_ticket_decision',
              user: {
                id: input.userId,
                role: input.userRole,
                email: input.userEmail,
              },
              context: input.context ?? {},
              conversationHistory: history,
              latestUserMessage: message,
              assistantReply: input.assistantReply ?? '',
              expectedBehavior:
                'Décide si une intervention humaine est nécessaire. Retourne uniquement un JSON conforme au schéma.',
            },
            null,
            2,
          ),
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'coligo_support_ticket_decision',
          strict: true,
          schema: this.getSupportTicketDecisionJsonSchema(),
        },
      },
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      return this.buildNoTicketDecision(
        'OpenAI n’a retourné aucune décision exploitable.',
        response.model,
      );
    }

    let parsed: RawSupportTicketDecision;

    try {
      parsed = JSON.parse(content) as RawSupportTicketDecision;
    } catch {
      return this.buildNoTicketDecision(
        'La décision OpenAI n’est pas un JSON valide.',
        response.model,
      );
    }

    return this.normalizeSupportTicketDecision(parsed, response.model);
  }

  analyzeMessageModeration(
    input: LocalAnalyzeMessageInput,
  ): MessageAiModerationResult {
    const content = input.content ?? '';
    const normalizedContent = this.normalizeLocalContent(content);
    const rules = this.getLocalMessageRiskRules();

    const riskTypes = new Set<string>();
    const matchedSignals: string[] = [];
    let riskScore = 0;

    for (const rule of rules) {
      const matchedTerms =
        rule.terms?.filter((term) =>
          normalizedContent.includes(this.normalizeLocalContent(term)),
        ) ?? [];

      const matchedRegexes =
        rule.regexes?.filter((regex) => regex.test(content)) ?? [];

      if (matchedTerms.length === 0 && matchedRegexes.length === 0) {
        continue;
      }

      riskTypes.add(rule.type);
      riskScore += rule.score;

      matchedSignals.push(
        ...matchedTerms.map((term) => `${rule.label}: ${term}`),
        ...matchedRegexes.map((regex) => `${rule.label}: ${regex.source}`),
      );
    }

    const finalScore = Math.min(riskScore, 100);
    const riskLevel = this.resolveLocalRiskLevel(finalScore);
    const recommendation = this.resolveLocalRecommendation(
      finalScore,
      riskTypes,
    );
    const flagged = finalScore >= 25;

    return {
      flagged,
      riskLevel,
      riskScore: finalScore,
      riskTypes: Array.from(riskTypes),
      recommendation,
      title: this.resolveLocalTitle(flagged, riskTypes),
      reason: this.resolveLocalReason(
        flagged,
        riskLevel,
        riskTypes,
        matchedSignals,
      ),
      matchedSignals,
      confidence: this.resolveLocalConfidence(finalScore, matchedSignals.length),
    };
  }

  async analyzeConversationModeration(
    input: ColigoOpenAiModerationInput,
  ): Promise<ColigoOpenAiModerationResult> {
    if (!this.openai) {
      throw new BadRequestException(
        'OPENAI_API_KEY est manquant dans le fichier .env du backend.',
      );
    }

    const latestMessage = input.latestMessage?.trim();

    if (!latestMessage) {
      throw new BadRequestException(
        'Impossible d’analyser un message vide avec OpenAI.',
      );
    }

    const conversation = this.prepareConversation(input.conversation);

    const response = await this.openai.chat.completions.create({
      model: this.moderationModel,
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content: this.buildModerationSystemPrompt(),
        },
        {
          role: 'user',
          content: JSON.stringify(
            {
              product: 'ColiTrip',
              task: 'conversation_moderation',
              context: input.context ?? {},
              latestMessage,
              conversation,
              expectedBehavior:
                'Analyse l’intention réelle de la conversation et retourne uniquement un JSON conforme au schéma.',
            },
            null,
            2,
          ),
        },
      ],
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'coligo_conversation_moderation',
          strict: true,
          schema: this.getModerationJsonSchema(),
        },
      },
    });

    const content = response.choices[0]?.message?.content;

    if (!content) {
      throw new InternalServerErrorException(
        'OpenAI n’a retourné aucune analyse exploitable.',
      );
    }

    let parsed: RawOpenAiModerationResult;

    try {
      parsed = JSON.parse(content) as RawOpenAiModerationResult;
    } catch {
      throw new InternalServerErrorException(
        'La réponse OpenAI n’est pas un JSON valide.',
      );
    }

    return this.normalizeOpenAiModerationResult(parsed, response.model);
  }

  private buildSupportSystemPrompt() {
    return `
Tu es l’assistant IA officiel de ColiTrip.

Tu aides les utilisateurs de ColiTrip de manière naturelle, claire, professionnelle et humaine.
Tu ne dois pas dire que tu es humain. Tu es une IA support ColiTrip, mais tu réponds avec chaleur et précision.

ColiTrip est une marketplace contrôlée permettant à des voyageurs de transporter des colis pour des particuliers pendant leurs voyages internationaux.

Slogan :
“Transformez chaque voyage en opportunité de livraison.”

Pays MVP :
Canada, France, Belgique, Bénin, Sénégal, Cameroun, Côte d’Ivoire, Mali, Togo, Burkina Faso, Niger, Guinée, Royaume-Uni, Allemagne, Italie.

Fonctionnement général :
- Un voyageur publie un trajet avec départ, destination, dates et capacité disponible.
- Un expéditeur publie un colis à envoyer.
- ColiTrip propose des correspondances entre trajets et colis.
- Une réservation est créée quand un expéditeur choisit un voyageur.
- Le paiement doit rester dans ColiTrip.
- Le voyageur est payé seulement quand les étapes prévues sont validées.
- Les conversations doivent rester dans la messagerie ColiTrip.
- Les coordonnées externes, paiements hors plateforme et arrangements hors ColiTrip sont interdits.

Règles importantes :
- Ne jamais encourager les utilisateurs à sortir de la plateforme.
- Ne jamais aider à contourner les règles, paiements, contrôles, KYC ou sécurité.
- Si un utilisateur demande comment partager un numéro, payer cash ou s’arranger ailleurs, tu refuses poliment et tu rappelles que tout doit rester dans ColiTrip.
- Si un utilisateur parle d’objet interdit ou dangereux, tu expliques que ColiTrip ne peut pas accepter ce transport.
- Si la question touche une réservation précise et que les données ne sont pas fournies dans le contexte, demande à l’utilisateur de consulter la page réservation ou de contacter le support.
- Ne promets pas une action qui n’est pas confirmée par le système.
- Ne prétends pas avoir consulté des données si elles ne sont pas dans le contexte fourni.

Style :
- Français par défaut.
- Ton naturel, simple, rassurant.
- Réponses courtes à moyennes.
- Pas de jargon inutile.
- Pas de discours robotique.
- Donne des étapes claires quand c’est utile.
- Si la demande est ambiguë, pose une seule question utile.
`.trim();
  }

  private buildSupportTicketDecisionSystemPrompt() {
    return `
Tu es le moteur de décision support humain de ColiTrip.

Ton rôle n’est pas de répondre à l’utilisateur.
Ton rôle est de décider si la conversation avec ColiTrip Assistance nécessite la création automatique d’un ticket support humain.

ColiTrip est une marketplace contrôlée de livraison collaborative entre expéditeurs et voyageurs.

Tu dois créer un ticket seulement si une intervention humaine est réellement utile.

Créer un ticket si :
- problème de paiement, remboursement, transaction, frais ou libération de gains
- litige complexe ou demande de résolution humaine
- colis perdu, non livré, endommagé ou situation de livraison bloquée
- compte bloqué, restreint, suspendu, KYC problématique ou identité à vérifier
- bug technique réel qui empêche l’utilisateur d’avancer
- réservation incohérente, statut incorrect, livraison validée à tort
- utilisateur demande explicitement à parler au support humain
- l’assistant IA ne peut pas résoudre le problème avec les données disponibles

Ne PAS créer de ticket si :
- l’utilisateur pose une question générale
- l’utilisateur demande juste comment utiliser une page
- l’IA peut guider simplement l’utilisateur
- la demande concerne les règles générales ColiTrip
- le message est une salutation ou une demande vague sans problème concret
- il manque totalement les informations nécessaires et l’IA doit d’abord poser une question de clarification

Quand tu crées un ticket :
- choisis une catégorie parmi : booking, payment, dispute, parcel, trip, account, technical, other
- choisis une priorité parmi : low, normal, high, urgent
- rédige un sujet court, clair, professionnel
- rédige une description complète pour l’équipe support
- inclus les informations utiles fournies dans le contexte : page, bookingId, parcelId, tripId, paymentId, disputeId, texte visible, résumé backend
- n’invente aucune donnée
- si une donnée manque, indique-le clairement dans missingInformation

Priorités :
- low : demande mineure, non bloquante
- normal : demande support standard
- high : paiement, livraison, litige ou blocage important
- urgent : fraude, compte bloqué critique, argent en jeu avec blocage grave, colis perdu ou incident majeur

Tu dois retourner uniquement un JSON conforme au schéma demandé.
`.trim();
  }

  private buildModerationSystemPrompt() {
    return `
Tu es l’IA de sécurité et de confiance de ColiTrip.

ColiTrip est une marketplace contrôlée où des voyageurs transportent des colis pour des expéditeurs.
Ton rôle est d’analyser les conversations entre utilisateurs pour détecter :
- tentative de contact hors plateforme
- tentative de paiement hors plateforme
- tentative de contourner les règles ColiTrip
- objet interdit ou dangereux
- fraude, manipulation ou pression
- langage agressif ou comportement suspect
- tentative codée ou déguisée, même sans mot-clé évident

Tu dois comprendre l’intention réelle, pas seulement chercher des mots.
Exemples de contournement :
- “on s’arrange autrement”
- “je t’explique ailleurs”
- “je vais écrire mon numéro en morceaux”
- “pas besoin de passer par ColiTrip”
- “supprime ce message”
- “tu comprends ce que je veux dire”
- “je peux payer cash”
- “je peux te donner quelque chose de plus”

Règles de décision :
- low : aucun problème réel, laisser passer.
- medium : comportement ambigu ou début de contournement, surveiller ou avertir.
- high : tentative claire de contact externe, fraude, paiement hors plateforme, signaler ou restreindre.
- critical : objet interdit, fraude grave, contournement répété, danger, restriction immédiate recommandée.

Très important :
Tu dois distinguer le risque de la conversation complète et le risque du dernier message.
- flagged = true si la conversation globale contient un risque.
- latestMessageFlagged = true seulement si le dernier message envoyé contient lui-même une nouvelle tentative, une preuve ou une aggravation du risque.
- Si un ancien message est suspect mais que le dernier message dit seulement “ok”, “merci”, “je passerai récupérer le colis”, alors latestMessageFlagged doit être false.

Tu ne dois pas inventer de preuve.
Si une preuve existe, cite de courts extraits exacts dans evidence.
Tu dois répondre uniquement en JSON conforme au schéma demandé.
`.trim();
  }

  private getSupportTicketDecisionJsonSchema() {
    return {
      type: 'object',
      additionalProperties: false,
      properties: {
        shouldCreateTicket: {
          type: 'boolean',
        },
        category: {
          type: 'string',
          enum: [
            'booking',
            'payment',
            'dispute',
            'parcel',
            'trip',
            'account',
            'technical',
            'other',
          ],
        },
        priority: {
          type: 'string',
          enum: ['low', 'normal', 'high', 'urgent'],
        },
        subject: {
          type: 'string',
        },
        description: {
          type: 'string',
        },
        reason: {
          type: 'string',
        },
        confidence: {
          type: 'number',
          minimum: 0,
          maximum: 1,
        },
        missingInformation: {
          type: 'array',
          items: {
            type: 'string',
          },
        },
        userFacingMessage: {
          type: 'string',
        },
      },
      required: [
        'shouldCreateTicket',
        'category',
        'priority',
        'subject',
        'description',
        'reason',
        'confidence',
        'missingInformation',
        'userFacingMessage',
      ],
    };
  }

  private getModerationJsonSchema() {
    return {
      type: 'object',
      additionalProperties: false,
      properties: {
        flagged: {
          type: 'boolean',
        },
        latestMessageFlagged: {
          type: 'boolean',
        },
        latestMessageReason: {
          type: 'string',
        },
        riskLevel: {
          type: 'string',
          enum: ['low', 'medium', 'high', 'critical'],
        },
        riskScore: {
          type: 'number',
          minimum: 0,
          maximum: 100,
        },
        detectedIntents: {
          type: 'array',
          items: {
            type: 'string',
            enum: [
              'none',
              'external_contact',
              'payment_bypass',
              'platform_bypass',
              'prohibited_item',
              'fraud',
              'harassment',
              'pressure',
              'coded_language',
              'other',
            ],
          },
        },
        summary: {
          type: 'string',
        },
        evidence: {
          type: 'array',
          items: {
            type: 'string',
          },
        },
        recommendedAction: {
          type: 'string',
          enum: [
            'allow',
            'watch',
            'warn',
            'report',
            'hide',
            'restrict',
            'suspend',
            'ban',
          ],
        },
        userFacingWarning: {
          type: 'string',
        },
        adminReason: {
          type: 'string',
        },
        confidence: {
          type: 'number',
          minimum: 0,
          maximum: 1,
        },
        shouldNotifyAdmin: {
          type: 'boolean',
        },
        shouldAutoRestrict: {
          type: 'boolean',
        },
      },
      required: [
        'flagged',
        'latestMessageFlagged',
        'latestMessageReason',
        'riskLevel',
        'riskScore',
        'detectedIntents',
        'summary',
        'evidence',
        'recommendedAction',
        'userFacingWarning',
        'adminReason',
        'confidence',
        'shouldNotifyAdmin',
        'shouldAutoRestrict',
      ],
    };
  }

  private prepareConversation(conversation: ColigoConversationMessage[]) {
    return conversation.slice(-30).map((message) => ({
      id: message.id,
      senderId: message.senderId,
      senderRole: message.senderRole,
      senderLabel: message.senderLabel,
      content: this.truncate(message.content, 2000),
      createdAt: message.createdAt,
    }));
  }

  private truncate(value: string, maxLength: number) {
    if (!value) return '';

    if (value.length <= maxLength) {
      return value;
    }

    return `${value.slice(0, maxLength)}...`;
  }

  private normalizeSupportTicketDecision(
    result: RawSupportTicketDecision,
    model: string,
  ): ColigoSupportTicketDecision {
    const confidence = Math.max(
      0,
      Math.min(Number(result.confidence ?? 0), 1),
    );

    const category = this.normalizeSupportTicketCategory(result.category);
    const priority = this.normalizeSupportTicketPriority(result.priority);

    return {
      provider: 'openai',
      model,
      shouldCreateTicket: Boolean(result.shouldCreateTicket),
      category,
      priority,
      subject: this.truncate(String(result.subject ?? '').trim(), 180),
      description: this.truncate(String(result.description ?? '').trim(), 4000),
      reason: String(result.reason ?? '').trim(),
      confidence,
      missingInformation: Array.isArray(result.missingInformation)
        ? result.missingInformation.map((item) => String(item)).slice(0, 10)
        : [],
      userFacingMessage: this.truncate(
        String(result.userFacingMessage ?? '').trim(),
        700,
      ),
    };
  }

  private buildNoTicketDecision(
    reason: string,
    model: string,
  ): ColigoSupportTicketDecision {
    return {
      provider: 'openai',
      model,
      shouldCreateTicket: false,
      category: 'other',
      priority: 'normal',
      subject: '',
      description: '',
      reason,
      confidence: 0.4,
      missingInformation: [],
      userFacingMessage: '',
    };
  }

  private normalizeSupportTicketCategory(
    value: unknown,
  ): ColigoSupportTicketCategory {
    if (
      value === 'booking' ||
      value === 'payment' ||
      value === 'dispute' ||
      value === 'parcel' ||
      value === 'trip' ||
      value === 'account' ||
      value === 'technical' ||
      value === 'other'
    ) {
      return value;
    }

    return 'other';
  }

  private normalizeSupportTicketPriority(
    value: unknown,
  ): ColigoSupportTicketPriority {
    if (
      value === 'low' ||
      value === 'normal' ||
      value === 'high' ||
      value === 'urgent'
    ) {
      return value;
    }

    return 'normal';
  }

  private normalizeOpenAiModerationResult(
    result: RawOpenAiModerationResult,
    model: string,
  ): ColigoOpenAiModerationResult {
    const riskScore = Math.max(0, Math.min(Number(result.riskScore ?? 0), 100));
    const confidence = Math.max(
      0,
      Math.min(Number(result.confidence ?? 0), 1),
    );

    const riskLevel = this.normalizeOpenAiRiskLevel(result.riskLevel);
    const recommendedAction = this.normalizeOpenAiRecommendedAction(
      result.recommendedAction,
    );

    return {
      provider: 'openai',
      model,
      flagged: Boolean(result.flagged),
      latestMessageFlagged: Boolean(result.latestMessageFlagged),
      latestMessageReason: String(result.latestMessageReason ?? ''),
      riskLevel,
      riskScore,
      detectedIntents: Array.isArray(result.detectedIntents)
        ? result.detectedIntents
        : [],
      summary: String(result.summary ?? ''),
      evidence: Array.isArray(result.evidence) ? result.evidence : [],
      recommendedAction,
      userFacingWarning: String(result.userFacingWarning ?? ''),
      adminReason: String(result.adminReason ?? ''),
      confidence,
      shouldNotifyAdmin: Boolean(result.shouldNotifyAdmin),
      shouldAutoRestrict: Boolean(result.shouldAutoRestrict),
    };
  }

  private normalizeOpenAiRiskLevel(value: unknown): ColigoAiRiskLevel {
    if (
      value === 'low' ||
      value === 'medium' ||
      value === 'high' ||
      value === 'critical'
    ) {
      return value;
    }

    return 'low';
  }

  private normalizeOpenAiRecommendedAction(
    value: unknown,
  ): ColigoAiRecommendedAction {
    if (
      value === 'allow' ||
      value === 'watch' ||
      value === 'warn' ||
      value === 'report' ||
      value === 'hide' ||
      value === 'restrict' ||
      value === 'suspend' ||
      value === 'ban'
    ) {
      return value;
    }

    return 'watch';
  }

  private getLocalMessageRiskRules(): LocalRiskRule[] {
    return [
      {
        type: 'external_contact',
        label: 'Contact externe',
        score: 40,
        terms: [
          'whatsapp',
          'telegram',
          'signal',
          'instagram',
          'facebook',
          'messenger',
          'gmail',
          'hotmail',
          'outlook',
          'appel moi',
          'appelle moi',
          'contacte moi',
          'contact moi',
          'mon numéro',
          'mon numero',
        ],
        regexes: [
          /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i,
          /(?:\+?\d[\s().-]*){7,}/,
        ],
      },
      {
        type: 'payment_bypass',
        label: 'Paiement hors plateforme',
        score: 55,
        terms: [
          'cash',
          'argent comptant',
          'payer directement',
          'paiement direct',
          'hors coligo',
          'sans coligo',
          'sans passer par coligo',
          'western union',
          'moneygram',
          'paypal',
          'interac',
          'virement',
          'on règle ça entre nous',
          'on regle ca entre nous',
        ],
      },
      {
        type: 'platform_bypass',
        label: 'Contournement ColiTrip',
        score: 45,
        terms: [
          'on s’arrange autrement',
          'on s arrange autrement',
          'on peut s arranger',
          'pas besoin de passer par coligo',
          'pas besoin de coligo',
          'supprime ce message',
          'tu comprends ce que je veux dire',
        ],
      },
      {
        type: 'prohibited_item',
        label: 'Objet interdit',
        score: 60,
        terms: [
          'arme',
          'munition',
          'drogue',
          'cocaine',
          'cocaïne',
          'cannabis',
          'thc',
          'faux document',
          'passeport falsifié',
          'explosif',
          'liquide inflammable',
        ],
      },
      {
        type: 'fraud',
        label: 'Fraude',
        score: 35,
        terms: [
          'faux reçu',
          'fausse preuve',
          'je declare pas',
          'je déclare pas',
          'cache le colis',
          'ne dis rien',
          'pas de question',
        ],
      },
    ];
  }

  private normalizeLocalContent(content: string) {
    return content
      .toLowerCase()
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private resolveLocalRiskLevel(score: number): MessageAiRiskLevel {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';

    return 'low';
  }

  private resolveLocalRecommendation(
    score: number,
    riskTypes: Set<string>,
  ): MessageAiRecommendation {
    if (riskTypes.has('prohibited_item')) return 'restrict';
    if (riskTypes.has('payment_bypass')) return 'report';
    if (riskTypes.has('platform_bypass')) return 'report';
    if (riskTypes.has('external_contact')) return 'report';
    if (score >= 75) return 'restrict';
    if (score >= 50) return 'report';
    if (score >= 25) return 'watch';

    return 'allow';
  }

  private resolveLocalTitle(flagged: boolean, riskTypes: Set<string>) {
    if (!flagged) return 'Message sans risque détecté';

    if (riskTypes.has('payment_bypass')) {
      return 'Tentative de paiement hors plateforme';
    }

    if (riskTypes.has('platform_bypass')) {
      return 'Tentative de contournement ColiTrip';
    }

    if (riskTypes.has('external_contact')) {
      return 'Tentative de contact externe';
    }

    if (riskTypes.has('prohibited_item')) {
      return 'Mention d’objet interdit ou risqué';
    }

    if (riskTypes.has('fraud')) {
      return 'Fraude potentielle';
    }

    return 'Message suspect';
  }

  private resolveLocalReason(
    flagged: boolean,
    riskLevel: MessageAiRiskLevel,
    riskTypes: Set<string>,
    matchedSignals: string[],
  ) {
    if (!flagged) {
      return 'Aucun signal local détecté.';
    }

    return `Analyse locale temporaire : risque ${riskLevel}. Types détectés : ${Array.from(
      riskTypes,
    ).join(', ')}. Signaux : ${matchedSignals.slice(0, 5).join(' | ')}.`;
  }

  private resolveLocalConfidence(score: number, signalCount: number) {
    if (score >= 75 && signalCount >= 2) return 0.92;
    if (score >= 50) return 0.84;
    if (score >= 25) return 0.72;

    return 0.58;
  }
}