import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/status/status_tone.dart';
import 'support_models.dart';
import 'support_providers.dart';

/// Détail d'un ticket + fil de discussion (PHASE 91-G).
/// `GET /support-tickets/:id` + réponse `POST /support-tickets/:id/messages`.
///
/// **Aucune action admin** (statut/priorité/note interne) exposée. Un ticket
/// **fermé** masque le champ de réponse. Logique et contrat **inchangés**.
class TicketDetailScreen extends ConsumerStatefulWidget {
  const TicketDetailScreen({super.key, required this.ticketId});

  final String ticketId;

  @override
  ConsumerState<TicketDetailScreen> createState() => _TicketDetailScreenState();
}

class _TicketDetailScreenState extends ConsumerState<TicketDetailScreen> {
  final _replyController = TextEditingController();
  bool _sending = false;

  @override
  void dispose() {
    _replyController.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    if (_sending) return;
    final s = AppStrings.of(context);
    final text = _replyController.text.trim();
    if (text.isEmpty) {
      showColiTripSnack(context, s.replyEmpty);
      return;
    }

    setState(() => _sending = true);
    try {
      await ref.read(supportServiceProvider).replyToTicket(widget.ticketId, text);
      _replyController.clear();
      ref.invalidate(supportTicketProvider(widget.ticketId));
      ref.invalidate(myTicketsProvider);
      if (!mounted) return;
      showColiTripSnack(context, s.replySent, tone: ColiTripTone.success);
    } on ApiException catch (e) {
      if (mounted) showColiTripSnack(context, e.message, tone: ColiTripTone.danger);
    } catch (_) {
      if (mounted) {
        showColiTripSnack(context, s.replyError, tone: ColiTripTone.danger);
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final async = ref.watch(supportTicketProvider(widget.ticketId));

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.ticketDetail,
              onBack: () => context.pop(),
            ),
            Expanded(
              child: async.when(
                loading: () => const ColiTripLoader(),
                error: (_, __) => ColiTripErrorState(
                  title: s.ticketLoadError,
                  onRetry: () =>
                      ref.invalidate(supportTicketProvider(widget.ticketId)),
                  retryLabel: s.retry,
                ),
                data: (ticket) => _content(context, s, ticket),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _content(BuildContext context, AppStrings s, SupportTicketDetail t) {
    final locale = Localizations.localeOf(context).languageCode;
    return Column(
      children: [
        Expanded(
          child: RefreshIndicator(
            onRefresh: () =>
                ref.refresh(supportTicketProvider(widget.ticketId).future),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(
                ColiTripSpacing.screenHMargin,
                ColiTripSpacing.s16,
                ColiTripSpacing.screenHMargin,
                ColiTripSpacing.s20,
              ),
              children: [
                _headerCard(s, t, locale),
                const SizedBox(height: ColiTripSpacing.s24),
                Text(s.conversation, style: ColiTripTypography.sectionTitle),
                const SizedBox(height: ColiTripSpacing.s12),
                if (t.messages.isEmpty)
                  Padding(
                    padding:
                        const EdgeInsets.symmetric(vertical: ColiTripSpacing.s16),
                    child: Text(s.noMessagesYet,
                        style: ColiTripTypography.bodyMedium),
                  )
                else
                  ...t.messages.map((m) => _MessageBubble(
                        message: m,
                        locale: locale,
                        adminLabel: s.supportAgentLabel,
                        youLabel: s.youLabel,
                      )),
              ],
            ),
          ),
        ),
        _replyBar(s, t),
      ],
    );
  }

  Widget _headerCard(AppStrings s, SupportTicketDetail t, String locale) {
    return ColiTripObjectCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(t.subject ?? '—', style: ColiTripTypography.cardTitle),
              ),
              const SizedBox(width: ColiTripSpacing.s8),
              ColiTripStatusBadge(
                label: s.supportStatusLabel(t.status),
                tone: statusTone(t.status),
              ),
            ],
          ),
          const SizedBox(height: ColiTripSpacing.s12),
          Wrap(
            spacing: ColiTripSpacing.s16,
            runSpacing: ColiTripSpacing.s4,
            children: [
              if (t.category != null)
                _meta(LucideIcons.tag, s.supportCategoryLabel(t.category!)),
              if (t.priority != null)
                _meta(LucideIcons.flag, '${s.priority}: ${t.priority}'),
              _meta(LucideIcons.calendar, Fmt.date(t.createdAt, locale)),
            ],
          ),
          if (t.description?.isNotEmpty == true) ...[
            const SizedBox(height: ColiTripSpacing.s12),
            Text(t.description!, style: ColiTripTypography.bodyLarge),
          ],
        ],
      ),
    );
  }

  Widget _meta(IconData icon, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: ColiTripIconSizes.inline, color: ColiTripColors.inkTertiary),
        const SizedBox(width: ColiTripSpacing.s4),
        Text(label, style: ColiTripTypography.bodySmall),
      ],
    );
  }

  Widget _replyBar(AppStrings s, SupportTicketDetail t) {
    // Ticket fermé → pas de champ de réponse (le backend refuse). Message clair.
    if (t.isClosed) {
      return DecoratedBox(
        decoration: const BoxDecoration(
          color: ColiTripColors.surfacePrimary,
          border: Border(top: ColiTripBorders.subtle),
        ),
        child: SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(ColiTripSpacing.s16,
                ColiTripSpacing.s16, ColiTripSpacing.s16, ColiTripSpacing.s20),
            child: Row(
              children: [
                const Icon(LucideIcons.lock,
                    size: ColiTripIconSizes.inline,
                    color: ColiTripColors.inkTertiary),
                const SizedBox(width: ColiTripSpacing.s8),
                Expanded(
                  child: Text(s.ticketClosedNotice,
                      style: ColiTripTypography.bodySmall),
                ),
              ],
            ),
          ),
        ),
      );
    }

    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.surfacePrimary,
        border: Border(top: ColiTripBorders.subtle),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(ColiTripSpacing.s12,
              ColiTripSpacing.s8, ColiTripSpacing.s12, ColiTripSpacing.s8),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: TextField(
                  controller: _replyController,
                  minLines: 1,
                  maxLines: 4,
                  maxLength: 4000,
                  textInputAction: TextInputAction.newline,
                  style: ColiTripTypography.bodyLarge,
                  decoration: InputDecoration(
                      hintText: s.replyHint, counterText: '', isDense: true),
                ),
              ),
              const SizedBox(width: ColiTripSpacing.s8),
              SizedBox(
                height: 44,
                child: FilledButton(
                  onPressed: _sending ? null : _send,
                  child: _sending
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2.2,
                            valueColor:
                                AlwaysStoppedAnimation<Color>(Colors.white),
                          ),
                        )
                      : Text(s.sendReply),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Bulle : support (gauche) ou utilisateur (droite), avec libellé d'auteur clair.
class _MessageBubble extends StatelessWidget {
  const _MessageBubble({
    required this.message,
    required this.locale,
    required this.adminLabel,
    required this.youLabel,
  });

  final SupportTicketMessage message;
  final String locale;
  final String adminLabel;
  final String youLabel;

  @override
  Widget build(BuildContext context) {
    final isAdmin = message.isAdmin;
    final label = isAdmin ? adminLabel : youLabel;
    final align = isAdmin ? CrossAxisAlignment.start : CrossAxisAlignment.end;
    final bubbleColor = isAdmin
        ? ColiTripColors.surfaceSecondary
        : ColiTripColors.brandPrimarySoft;

    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
      child: Column(
        crossAxisAlignment: align,
        children: [
          Text(label,
              style: ColiTripTypography.caption.copyWith(
                fontWeight: FontWeight.w700,
                color: isAdmin
                    ? ColiTripColors.brandPrimary
                    : ColiTripColors.inkSecondary,
              )),
          const SizedBox(height: 3),
          Container(
            constraints:
                BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.82),
            padding: const EdgeInsets.symmetric(
                horizontal: ColiTripSpacing.s16, vertical: ColiTripSpacing.s12),
            decoration: BoxDecoration(
              color: bubbleColor,
              borderRadius: ColiTripRadius.lgAll,
            ),
            child: Text(message.text ?? '', style: ColiTripTypography.bodyLarge),
          ),
          if (message.createdAt != null) ...[
            const SizedBox(height: 3),
            Text(Fmt.date(message.createdAt, locale),
                style: ColiTripTypography.caption),
          ],
        ],
      ),
    );
  }
}
