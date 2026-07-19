import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/conversation.dart';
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
      appBar: AppBar(title: Text(s.navMessages)),
      body: RefreshIndicator(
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
                  icon: LucideIcons.messageSquare,
                  title: s.noConversationsTitle,
                  subtitle: s.noConversationsSubtitle,
                ),
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.symmetric(vertical: 8),
              itemCount: items.length,
              separatorBuilder: (_, __) =>
                  const Divider(height: 1, color: ColiGoTheme.border),
              itemBuilder: (_, i) => _ConversationTile(conversation: items[i]),
            );
          },
        ),
      ),
    );
  }
}

class _ConversationTile extends StatelessWidget {
  const _ConversationTile({required this.conversation});

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final title = conversation.otherUserName ??
        '${s.bookingRef} ${_shortRef(conversation.bookingId)}';
    final preview = conversation.lastMessage ?? s.noMessagesYet;
    final unread = conversation.unreadCount;

    return ListTile(
      onTap: () => context.push(
        '/messages/${conversation.bookingId}',
        extra: conversation,
      ),
      leading: const CircleAvatar(
        radius: 22,
        backgroundColor: Color(0xFFEAF4FF),
        child: Icon(LucideIcons.user, color: ColiGoTheme.primary),
      ),
      title: Text(
        title,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(
          fontWeight: FontWeight.w800,
          color: ColiGoTheme.textStrong,
          fontSize: 15,
        ),
      ),
      subtitle: Text(
        preview,
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
        style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 13),
      ),
      trailing: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text(
            Fmt.date(conversation.lastMessageAt, locale),
            style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 11),
          ),
          const SizedBox(height: 6),
          if (unread > 0)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
              decoration: const BoxDecoration(
                color: ColiGoTheme.primary,
                shape: BoxShape.circle,
              ),
              child: Text(
                '$unread',
                style: const TextStyle(
                  color: Colors.white,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
        ],
      ),
    );
  }

  String _shortRef(String id) =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();
}
