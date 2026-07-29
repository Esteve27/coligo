import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/conversation.dart';

/// Messages (PHASE 91-G) — liste légère des conversations (une par réservation).
/// `GET /messaging/conversations`. Aucune recherche/filtre ajoutés.
class MessagesScreen extends ConsumerWidget {
  const MessagesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final conversations = ref.watch(conversationsProvider);

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.navMessages,
              subtitle: s.tr('Vos échanges liés aux réservations.',
                  'Your booking-related conversations.'),
            ),
            Expanded(
              child: conversations.when(
                loading: () => const _MsgSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(conversationsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () => ref.refresh(conversationsProvider.future),
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.6,
                            child: ColiTripEmptyState(
                              icon: LucideIcons.messagesSquare,
                              title: s.noConversationsTitle,
                              message: s.noConversationsSubtitle,
                            ),
                          ),
                        ],
                      ),
                    );
                  }
                  return RefreshIndicator(
                    onRefresh: () => ref.refresh(conversationsProvider.future),
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(
                          vertical: ColiTripSpacing.s8),
                      itemCount: items.length,
                      separatorBuilder: (_, __) => const Divider(
                          height: 1, color: ColiTripColors.borderSubtle),
                      itemBuilder: (_, i) => _ConversationRow(conversation: items[i]),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ConversationRow extends StatelessWidget {
  const _ConversationRow({required this.conversation});

  final Conversation conversation;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final title = conversation.otherUserName ??
        '${s.bookingRef} ${_shortRef(conversation.bookingId)}';
    final preview = conversation.lastMessage ?? s.noMessagesYet;
    final unread = conversation.unreadCount;
    final initials = _initials(title);

    return Material(
      type: MaterialType.transparency,
      child: InkWell(
        onTap: () => context.push('/messages/${conversation.bookingId}',
            extra: conversation),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: ColiTripSpacing.screenHMargin,
            vertical: ColiTripSpacing.s12,
          ),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                alignment: Alignment.center,
                decoration: const BoxDecoration(
                  color: ColiTripColors.brandPrimarySoft,
                  shape: BoxShape.circle,
                ),
                child: Text(initials,
                    style: ColiTripTypography.labelMedium
                        .copyWith(color: ColiTripColors.brandPrimary)),
              ),
              const SizedBox(width: ColiTripSpacing.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: unread > 0
                            ? ColiTripTypography.cardTitle
                            : ColiTripTypography.cardTitle
                                .copyWith(fontWeight: FontWeight.w500)),
                    const SizedBox(height: 2),
                    Text(preview,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: ColiTripTypography.bodySmall.copyWith(
                          color: unread > 0
                              ? ColiTripColors.inkPrimary
                              : ColiTripColors.inkSecondary,
                        )),
                  ],
                ),
              ),
              const SizedBox(width: ColiTripSpacing.s8),
              Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Text(Fmt.date(conversation.lastMessageAt, locale),
                      style: ColiTripTypography.caption),
                  const SizedBox(height: 6),
                  if (unread > 0) ColiTripUnreadDot(count: unread),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  static String _shortRef(String id) =>
      id.length >= 8 ? id.substring(0, 8).toUpperCase() : id.toUpperCase();

  static String _initials(String name) {
    final parts = name.trim().split(RegExp(r'\s+')).where((p) => p.isNotEmpty);
    if (parts.isEmpty) return '?';
    return parts.take(2).map((p) => p[0]).join().toUpperCase();
  }
}

class _MsgSkeleton extends StatelessWidget {
  const _MsgSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(ColiTripSpacing.screenHMargin),
      children: List.generate(
        6,
        (_) => const Padding(
          padding: EdgeInsets.symmetric(vertical: ColiTripSpacing.s12),
          child: Row(
            children: [
              ColiTripSkeleton(width: 44, height: 44, radius: 22),
              SizedBox(width: ColiTripSpacing.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ColiTripSkeleton(height: 12),
                    SizedBox(height: ColiTripSpacing.s8),
                    ColiTripSkeleton(width: 180, height: 10),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
