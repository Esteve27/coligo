import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/notification_item.dart';
import 'notification_navigation.dart';
import 'notification_providers.dart';

/// Notifications (PHASE 91-G) — liste légère. `GET /notifications/me` + marquage
/// lu réel (`PATCH /notifications/:id/read`, `.../me/read-all`). Logique inchangée.
class NotificationsScreen extends ConsumerWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final notifications = ref.watch(notificationsProvider);
    final hasUnread = notifications.valueOrNull?.any((n) => !n.isRead) ?? false;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.notifications,
              onBack: () => context.pop(),
              actions: [
                if (hasUnread)
                  ColiTripIconButton(
                    icon: LucideIcons.checkCheck,
                    semanticLabel: s.markAllRead,
                    onPressed: () async {
                      try {
                        await ref
                            .read(notificationServiceProvider)
                            .markAllAsRead();
                        ref.invalidate(notificationsProvider);
                        ref.invalidate(notificationsUnreadCountProvider);
                      } catch (_) {
                        if (context.mounted) {
                          showColiTripSnack(context, s.markAllReadError,
                              tone: ColiTripTone.danger);
                        }
                      }
                    },
                  ),
              ],
            ),
            Expanded(
              child: notifications.when(
                loading: () => const _NotifSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(notificationsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () {
                        ref.invalidate(notificationsUnreadCountProvider);
                        return ref.refresh(notificationsProvider.future);
                      },
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.6,
                            child: ColiTripEmptyState(
                              icon: LucideIcons.bellOff,
                              title: s.noNotificationsTitle,
                              message: s.noNotificationsSubtitle,
                            ),
                          ),
                        ],
                      ),
                    );
                  }
                  return RefreshIndicator(
                    onRefresh: () {
                      ref.invalidate(notificationsUnreadCountProvider);
                      return ref.refresh(notificationsProvider.future);
                    },
                    child: ListView.separated(
                      padding: const EdgeInsets.symmetric(
                          vertical: ColiTripSpacing.s8),
                      itemCount: items.length,
                      separatorBuilder: (_, __) => const Divider(
                          height: 1, color: ColiTripColors.borderSubtle),
                      itemBuilder: (_, i) => _NotifRow(item: items[i]),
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

class _NotifRow extends ConsumerWidget {
  const _NotifRow({required this.item});

  final NotificationItem item;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final unread = !item.isRead;

    return Material(
      type: MaterialType.transparency,
      child: InkWell(
        onTap: () async {
          final route = notificationRoute(item);
          if (!item.isRead) {
            try {
              await ref.read(notificationServiceProvider).markAsRead(item.id);
              ref.invalidate(notificationsProvider);
              ref.invalidate(notificationsUnreadCountProvider);
            } catch (_) {
              if (context.mounted) {
                showColiTripSnack(context, s.markReadError,
                    tone: ColiTripTone.danger);
              }
            }
          }
          if (route != null && context.mounted) context.push(route);
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: ColiTripSpacing.screenHMargin,
            vertical: ColiTripSpacing.s12,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 40,
                height: 40,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: unread
                      ? ColiTripColors.brandPrimarySoft
                      : ColiTripColors.surfaceSecondary,
                  shape: BoxShape.circle,
                ),
                child: Icon(LucideIcons.bell,
                    size: ColiTripIconSizes.inline,
                    color: unread
                        ? ColiTripColors.brandPrimary
                        : ColiTripColors.inkTertiary),
              ),
              const SizedBox(width: ColiTripSpacing.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item.title ?? '—',
                      style: unread
                          ? ColiTripTypography.labelLarge
                          : ColiTripTypography.cardTitle.copyWith(
                              fontWeight: FontWeight.w500),
                    ),
                    if (item.message?.isNotEmpty == true) ...[
                      const SizedBox(height: 2),
                      Text(item.message!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: ColiTripTypography.bodySmall),
                    ],
                    const SizedBox(height: 4),
                    Text(Fmt.date(item.createdAt, locale),
                        style: ColiTripTypography.caption),
                  ],
                ),
              ),
              if (unread) ...[
                const SizedBox(width: ColiTripSpacing.s8),
                const Padding(
                  padding: EdgeInsets.only(top: 6),
                  child: ColiTripUnreadDot(),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _NotifSkeleton extends StatelessWidget {
  const _NotifSkeleton();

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
              ColiTripSkeleton(width: 40, height: 40, radius: 20),
              SizedBox(width: ColiTripSpacing.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    ColiTripSkeleton(height: 12),
                    SizedBox(height: ColiTripSpacing.s8),
                    ColiTripSkeleton(width: 160, height: 10),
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
