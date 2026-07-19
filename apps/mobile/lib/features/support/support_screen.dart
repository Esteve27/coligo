import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/state_views.dart';
import '../../shared/widgets/status_chip.dart';

/// Support — liste de mes tickets (`GET /support-tickets/me`) + création.
/// Réf. web `/support`.
class SupportScreen extends ConsumerWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final tickets = ref.watch(myTicketsProvider);

    return Scaffold(
      appBar: AppBar(title: Text(s.support)),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => context.push('/support/new'),
        icon: const Icon(LucideIcons.plus),
        label: Text(s.newTicket),
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(myTicketsProvider.future),
        child: tickets.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(myTicketsProvider),
          ),
          data: (items) {
            if (items.isEmpty) {
              return RefreshableCenter(
                child: EmptyStateView(
                  icon: LucideIcons.lifeBuoy,
                  title: s.noTicketsTitle,
                  subtitle: s.noTicketsSubtitle,
                  actionLabel: s.newTicket,
                  onAction: () => context.push('/support/new'),
                ),
              );
            }
            return ListView.builder(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
              itemCount: items.length,
              itemBuilder: (_, i) {
                final t = items[i];
                final locale = Localizations.localeOf(context).languageCode;
                return Card(
                  margin: const EdgeInsets.only(bottom: 12),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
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
                                  fontSize: 15,
                                  color: ColiGoTheme.textStrong,
                                ),
                              ),
                            ),
                            StatusChip(
                              status: t.status == 'resolved' ||
                                      t.status == 'closed'
                                  ? 'delivered'
                                  : 'published',
                              label: s.supportStatusLabel(t.status),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Text(
                              t.category != null
                                  ? s.supportCategoryLabel(t.category!)
                                  : '—',
                              style: const TextStyle(
                                  color: ColiGoTheme.textMuted, fontSize: 13),
                            ),
                            const Spacer(),
                            Text(
                              Fmt.date(t.createdAt, locale),
                              style: const TextStyle(
                                  color: ColiGoTheme.textMuted, fontSize: 12),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              },
            );
          },
        ),
      ),
    );
  }
}
