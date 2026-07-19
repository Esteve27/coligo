import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/notification_item.dart';
import '../../shared/widgets/state_views.dart';

/// Notifications — `GET /notifications/me`. Marquage lu réel
/// (`PATCH /notifications/:id/read` et `.../me/read-all`). Réf. web `/notifications`.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final notifications = ref.watch(notificationsProvider);

    return Scaffold(
      appBar: AppBar(
        title: Text(s.notifications),
        actions: [
          if (notifications.valueOrNull?.any((n) => !n.isRead) ?? false)
            IconButton(
              tooltip: s.markAllRead,
              icon: const Icon(LucideIcons.checkCheck),
              onPressed: () async {
                await ref.read(notificationServiceProvider).markAllAsRead();
                ref.invalidate(notificationsProvider);
              },
            ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(notificationsProvider.future),
        child: notifications.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(notificationsProvider),
          ),
          data: (items) {
            if (items.isEmpty) {
              return RefreshableCenter(
                child: EmptyStateView(
                  icon: LucideIcons.bell,
                  title: s.noNotificationsTitle,
                  subtitle: s.noNotificationsSubtitle,
                ),
              );
            }
            return ListView.separated(
              padding: const EdgeInsets.symmetric(vertical: 8),
              itemCount: items.length,
              separatorBuilder: (_, __) =>
                  const Divider(height: 1, color: ColiGoTheme.border),
              itemBuilder: (_, i) => _NotificationTile(item: items[i]),
            );
          },
        ),
      ),
    );
  }
}

class _NotificationTile extends ConsumerWidget {
  const _NotificationTile({required this.item});

  final NotificationItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = Localizations.localeOf(context).languageCode;
    final unread = !item.isRead;

    return ListTile(
      onTap: unread
          ? () async {
              await ref.read(notificationServiceProvider).markAsRead(item.id);
              ref.invalidate(notificationsProvider);
            }
          : null,
      leading: CircleAvatar(
        radius: 20,
        backgroundColor: unread ? const Color(0xFFEAF4FF) : ColiGoTheme.scaffoldBg,
        child: Icon(
          LucideIcons.bell,
          size: 18,
          color: unread ? ColiGoTheme.primary : ColiGoTheme.textMuted,
        ),
      ),
      title: Text(
        item.title ?? '—',
        style: TextStyle(
          fontWeight: unread ? FontWeight.w800 : FontWeight.w600,
          color: ColiGoTheme.textStrong,
          fontSize: 14,
        ),
      ),
      subtitle: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (item.message?.isNotEmpty == true)
            Text(
              item.message!,
              style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 13),
            ),
          const SizedBox(height: 2),
          Text(
            Fmt.date(item.createdAt, locale),
            style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 11),
          ),
        ],
      ),
      trailing: unread
          ? Container(
              width: 10,
              height: 10,
              decoration: const BoxDecoration(
                color: ColiGoTheme.primary,
                shape: BoxShape.circle,
              ),
            )
          : null,
    );
  }
}
