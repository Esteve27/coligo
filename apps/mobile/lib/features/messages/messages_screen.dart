import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/conversation.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';

/// Messages — liste des conversations (une par réservation).
/// `GET /messaging/conversations`. Réf. web `/messages`.
class MessagesScreen extends ConsumerWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final conversations = ref.watch(conversationsProvider);

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            kind: ColigoHeaderKind.list,
            title: s.navMessages,
            subtitle: s.tr('Vos échanges liés aux réservations.',
                'Your booking-related conversations.'),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(conversationsProvider.future),
              child: conversations.when(
                loading: () => const LoadingView(),
                error: (_, __) => ErrorStateView(
                  message: s.loadError,
                  onRetry: () => ref.invalidate(conversationsProvider),
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshableCenter(
                      child: EmptyStateView(
                        icon: LucideIcons.messagesSquare,
                        title: s.noConversationsTitle,
                        subtitle: s.noConversationsSubtitle,
                        hint: s.tr(
                            'Une conversation s’ouvre automatiquement dès qu’une réservation lie un expéditeur et un voyageur.',
                            'A conversation opens automatically once a booking links a sender and a traveler.'),
                      ),
                    );
                  }
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                    itemCount: items.length,
                    itemBuilder: (_, i) =>
                        _ConversationCard(conversation: items[i]),
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ConversationCard extends StatelessWidget {
  const _ConversationCard({required this.conversation});

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final title = conversation.otherUserName ??
        '${s.bookingRef} ${_shortRef(conversation.bookingId)}';
    final preview = conversation.lastMessage ?? s.noMessagesYet;
    final unread = conversation.unreadCount;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: ColigoSectionCard(
        padding: const EdgeInsets.all(14),
        onTap: () => context.push(
          '/messages/${conversation.bookingId}',
          extra: conversation,
        ),
        child: Row(
          children: [
            Container(
              width: 46,
              height: 46,
              decoration: BoxDecoration(
                color: ColiGoTheme.tintBlue,
                borderRadius: BorderRadius.circular(14),
              ),
              child: const Icon(LucideIcons.user, color: ColiGoTheme.primary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontWeight:
                          unread > 0 ? FontWeight.w900 : FontWeight.w800,
                      color: ColiGoTheme.textStrong,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    preview,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: unread > 0
                          ? ColiGoTheme.textStrong
                          : ColiGoTheme.textMuted,
                      fontSize: 13,
                      fontWeight:
                          unread > 0 ? FontWeight.w600 : FontWeight.w400,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  Fmt.date(conversation.lastMessageAt, locale),
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 11),
                ),
                const SizedBox(height: 6),
                if (unread > 0)
                  Container(
                    padding: const EdgeInsets.all(6),
                    constraints:
                        const BoxConstraints(minWidth: 22, minHeight: 22),
                    decoration: const BoxDecoration(
                      color: ColiGoTheme.primary,
                      shape: BoxShape.circle,
                    ),
                    child: Text(
                      '$unread',
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  String _shortRef(String id) =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();
}
