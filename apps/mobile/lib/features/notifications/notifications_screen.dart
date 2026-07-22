import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/notification_item.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'notification_navigation.dart';
import 'notification_providers.dart';

/// Notifications — `GET /notifications/me`. Marquage lu réel
/// (`PATCH /notifications/:id/read` et `.../me/read-all`). Réf. web `/notifications`.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final notifications = ref.watch(notificationsProvider);
    final hasUnread =
        notifications.valueOrNull?.any((n) => !n.isRead) ?? false;

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.notifications,
            actions: [
              if (hasUnread)
                ColigoHeaderIconButton(
                  icon: LucideIcons.checkCheck,
                  tooltip: s.markAllRead,
                  onTap: () async {
                    final messenger = ScaffoldMessenger.of(context);
                    try {
                      await ref
                          .read(notificationServiceProvider)
                          .markAllAsRead();
                      ref.invalidate(notificationsProvider);
                      ref.invalidate(notificationsUnreadCountProvider);
                    } catch (_) {
                      // Échec réseau : message clair, aucun crash, aucune donnée sensible.
                      messenger
                        ..hideCurrentSnackBar()
                        ..showSnackBar(
                            SnackBar(content: Text(s.markAllReadError)));
                    }
                  },
                ),
            ],
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () {
                ref.invalidate(notificationsUnreadCountProvider);
                return ref.refresh(notificationsProvider.future);
              },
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
                        icon: LucideIcons.bellOff,
                        title: s.noNotificationsTitle,
                        subtitle: s.noNotificationsSubtitle,
                        hint: s.tr(
                            'Réservations, paiements et messages déclenchent des notifications ici.',
                            'Bookings, payments and messages trigger notifications here.'),
                      ),
                    );
                  }
                  return ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 24),
                    itemCount: items.length,
                    itemBuilder: (_, i) => _NotificationCard(item: items[i]),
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

class _NotificationCard extends ConsumerWidget {
  const _NotificationCard({required this.item});

  final NotificationItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final locale = Localizations.localeOf(context).languageCode;
    final unread = !item.isRead;

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: ColigoSectionCard(
        padding: const EdgeInsets.all(14),
        onTap: () async {
          final route = notificationRoute(item);
          final messenger = ScaffoldMessenger.of(context);
          final s = AppStrings.of(context);
          // Marquer lu (une seule fois) si non lu. Échec réseau **non bloquant** :
          // on affiche un message et on ouvre quand même la cible.
          if (!item.isRead) {
            try {
              await ref.read(notificationServiceProvider).markAsRead(item.id);
              ref.invalidate(notificationsProvider);
              ref.invalidate(notificationsUnreadCountProvider);
            } catch (_) {
              messenger
                ..hideCurrentSnackBar()
                ..showSnackBar(SnackBar(content: Text(s.markReadError)));
            }
          }
          // Navigation sûre : uniquement vers une route existante.
          if (route != null && context.mounted) {
            context.push(route);
          }
        },
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: unread ? ColiGoTheme.tintBlue : ColiGoTheme.surfaceSoft,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(LucideIcons.bell,
                  size: 18,
                  color: unread ? ColiGoTheme.primary : ColiGoTheme.textMuted),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    item.title ?? '—',
                    style: TextStyle(
                      fontWeight: unread ? FontWeight.w800 : FontWeight.w600,
                      color: ColiGoTheme.textStrong,
                      fontSize: 14.5,
                    ),
                  ),
                  if (item.message?.isNotEmpty == true) ...[
                    const SizedBox(height: 3),
                    Text(
                      item.message!,
                      style: const TextStyle(
                          color: ColiGoTheme.textMuted, fontSize: 13, height: 1.35),
                    ),
                  ],
                  const SizedBox(height: 5),
                  Text(
                    Fmt.date(item.createdAt, locale),
                    style: const TextStyle(
                        color: ColiGoTheme.textMuted, fontSize: 11.5),
                  ),
                ],
              ),
            ),
            if (unread)
              Container(
                margin: const EdgeInsets.only(top: 4, left: 6),
                width: 9,
                height: 9,
                decoration: const BoxDecoration(
                    color: ColiGoTheme.primary, shape: BoxShape.circle),
              ),
          ],
        ),
      ),
    );
  }
}
