import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'support_models.dart';
import 'support_providers.dart';

/// Détail d'un ticket support + **fil de discussion** (`GET /support-tickets/:id`)
/// et **réponse utilisateur** (`POST /support-tickets/:id/messages`).
///
/// **Aucune action admin** (statut/priorité/note interne) n'est exposée ici :
/// l'utilisateur ne peut que lire le fil et répondre. Un ticket **fermé** masque
/// le champ de réponse (le backend refuserait de toute façon).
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
    final messenger = ScaffoldMessenger.of(context);
    final text = _replyController.text.trim();

    if (text.isEmpty) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(s.replyEmpty)));
      return;
    }

    setState(() => _sending = true);
    try {
      await ref
          .read(supportServiceProvider)
          .replyToTicket(widget.ticketId, text);
      _replyController.clear();
      ref.invalidate(supportTicketProvider(widget.ticketId));
      ref.invalidate(myTicketsProvider); // statut/lastMessage peuvent changer
      if (!mounted) return;
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.replySent),
          backgroundColor: ColiGoTheme.success,
        ));
    } on ApiException catch (e) {
      if (!mounted) return;
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(s.replyError)));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final async = ref.watch(supportTicketProvider(widget.ticketId));

    return Scaffold(
      appBar: AppBar(title: Text(s.ticketDetail)),
      body: async.when(
        loading: () => const LoadingView(),
        error: (_, __) => ErrorStateView(
          message: s.ticketLoadError,
          onRetry: () => ref.invalidate(supportTicketProvider(widget.ticketId)),
        ),
        data: (ticket) => _content(context, s, ticket),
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
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 20),
              children: [
                _headerCard(s, t, locale),
                const SizedBox(height: 16),
                ColigoSectionTitle(s.conversation),
                const SizedBox(height: 4),
                if (t.messages.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 18),
                    child: Text(
                      s.noMessagesYet,
                      style: const TextStyle(color: ColiGoTheme.textMuted),
                    ),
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
    return ColigoSectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  t.subject ?? '—',
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 16,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              ColigoStatusBadge.fromStatus(
                  t.status, s.supportStatusLabel(t.status)),
            ],
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 14,
            runSpacing: 4,
            children: [
              if (t.category != null)
                _meta(LucideIcons.tag, s.supportCategoryLabel(t.category!)),
              if (t.priority != null)
                _meta(LucideIcons.flag, '${s.priority}: ${t.priority}'),
              _meta(LucideIcons.calendar, Fmt.date(t.createdAt, locale)),
            ],
          ),
          if (t.description?.isNotEmpty == true) ...[
            const SizedBox(height: 12),
            Text(
              t.description!,
              style: const TextStyle(
                  color: ColiGoTheme.textStrong, fontSize: 13.5, height: 1.4),
            ),
          ],
        ],
      ),
    );
  }

  Widget _meta(IconData icon, String label) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 13, color: ColiGoTheme.textMuted),
        const SizedBox(width: 5),
        Text(label,
            style:
                const TextStyle(color: ColiGoTheme.textMuted, fontSize: 12.5)),
      ],
    );
  }

  Widget _replyBar(AppStrings s, SupportTicketDetail t) {
    // Ticket fermé → pas de champ de réponse (le backend refuse). Message clair.
    if (t.isClosed) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 20),
        decoration: const BoxDecoration(
          color: ColiGoTheme.surface,
          border: Border(top: BorderSide(color: ColiGoTheme.border)),
        ),
        child: Row(
          children: [
            const Icon(LucideIcons.lock, size: 16, color: ColiGoTheme.textMuted),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                s.ticketClosedNotice,
                style:
                    const TextStyle(color: ColiGoTheme.textMuted, fontSize: 12.5),
              ),
            ),
          ],
        ),
      );
    }

    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
        decoration: const BoxDecoration(
          color: ColiGoTheme.surface,
          border: Border(top: BorderSide(color: ColiGoTheme.border)),
        ),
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
                decoration: InputDecoration(
                  hintText: s.replyHint,
                  counterText: '',
                  border: const OutlineInputBorder(),
                  isDense: true,
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                ),
              ),
            ),
            const SizedBox(width: 8),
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
    );
  }
}

/// Bulle de message : à **gauche** (support/admin) ou à **droite** (utilisateur),
/// avec un libellé d'auteur clair.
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
    final bubbleColor =
        isAdmin ? ColiGoTheme.surfaceSoft : ColiGoTheme.tintBlue;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: align,
        children: [
          Text(
            label,
            style: TextStyle(
              fontSize: 11.5,
              fontWeight: FontWeight.w800,
              color: isAdmin ? ColiGoTheme.primary : ColiGoTheme.textMuted,
            ),
          ),
          const SizedBox(height: 3),
          Container(
            constraints: BoxConstraints(
                maxWidth: MediaQuery.of(context).size.width * 0.82),
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
            decoration: BoxDecoration(
              color: bubbleColor,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: ColiGoTheme.border),
            ),
            child: Text(
              message.text ?? '',
              style: const TextStyle(
                  color: ColiGoTheme.textStrong, fontSize: 13.5, height: 1.35),
            ),
          ),
          if (message.createdAt != null) ...[
            const SizedBox(height: 3),
            Text(
              Fmt.date(message.createdAt, locale),
              style:
                  const TextStyle(color: ColiGoTheme.textMuted, fontSize: 11),
            ),
          ],
        ],
      ),
    );
  }
}
