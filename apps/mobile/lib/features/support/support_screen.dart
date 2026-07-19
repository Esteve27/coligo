import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';

/// Support — liste de mes tickets (`GET /support-tickets/me`) + création.
/// Réf. web `/support`.
class SupportScreen extends ConsumerWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final tickets = ref.watch(myTicketsProvider);

    return Scaffold(
      // Un seul appel à l'action : le FAB n'apparaît que si des tickets existent
      // (l'état vide porte déjà son propre CTA).
      floatingActionButton: (tickets.valueOrNull?.isNotEmpty ?? false)
          ? FloatingActionButton.extended(
              onPressed: () => context.push('/support/new'),
              icon: const Icon(LucideIcons.plus),
              label: Text(s.newTicket),
            )
          : null,
      body: Column(
        children: [
          ColigoGradientHeader(
            title: s.support,
            subtitle: s.tr('Une question ? Nous sommes là pour vous aider.',
                'A question? We’re here to help.'),
            showBack: true,
            compact: true,
            leadingIcon: LucideIcons.lifeBuoy,
          ),
          Expanded(
            child: RefreshIndicator(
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
                      final locale =
                          Localizations.localeOf(context).languageCode;
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 12),
                        child: ColigoSectionCard(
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
                                  ColigoStatusBadge.fromStatus(
                                      t.status, s.supportStatusLabel(t.status)),
                                ],
                              ),
                              const SizedBox(height: 10),
                              Row(
                                children: [
                                  const Icon(LucideIcons.tag,
                                      size: 13, color: ColiGoTheme.textMuted),
                                  const SizedBox(width: 5),
                                  Text(
                                    t.category != null
                                        ? s.supportCategoryLabel(t.category!)
                                        : '—',
                                    style: const TextStyle(
                                        color: ColiGoTheme.textMuted,
                                        fontSize: 12.5),
                                  ),
                                  const Spacer(),
                                  Text(
                                    Fmt.date(t.createdAt, locale),
                                    style: const TextStyle(
                                        color: ColiGoTheme.textMuted,
                                        fontSize: 12),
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
          ),
        ],
      ),
    );
  }
}
