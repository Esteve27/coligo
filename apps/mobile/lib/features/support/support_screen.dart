import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/status/status_tone.dart';

/// Support (PHASE 91-G) — liste de mes tickets (`GET /support-tickets/me`) +
/// création. Présenté comme une aide, **jamais** comme un parcours de litige.
class SupportScreen extends ConsumerWidget {
  const SupportScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final tickets = ref.watch(myTicketsProvider);
    final hasItems = tickets.valueOrNull?.isNotEmpty ?? false;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      bottomNavigationBar: hasItems
          ? _NewTicketBar(onTap: () => context.push('/support/new'))
          : null,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.support,
              subtitle: s.tr('Une question ? Nous sommes là pour vous aider.',
                  'A question? We’re here to help.'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: tickets.when(
                loading: () => const _TicketSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(myTicketsProvider),
                  retryLabel: s.retry,
                ),
                data: (items) {
                  if (items.isEmpty) {
                    return RefreshIndicator(
                      onRefresh: () => ref.refresh(myTicketsProvider.future),
                      child: ListView(
                        children: [
                          SizedBox(
                            height: MediaQuery.sizeOf(context).height * 0.62,
                            child: _EmptyTickets(
                                onCreate: () => context.push('/support/new')),
                          ),
                        ],
                      ),
                    );
                  }
                  final locale = Localizations.localeOf(context).languageCode;
                  return RefreshIndicator(
                    onRefresh: () => ref.refresh(myTicketsProvider.future),
                    child: ListView.builder(
                      padding: const EdgeInsets.fromLTRB(
                        ColiTripSpacing.screenHMargin,
                        ColiTripSpacing.s16,
                        ColiTripSpacing.screenHMargin,
                        ColiTripSpacing.s24,
                      ),
                      itemCount: items.length,
                      itemBuilder: (_, i) {
                        final t = items[i];
                        return Padding(
                          padding:
                              const EdgeInsets.only(bottom: ColiTripSpacing.s12),
                          child: ColiTripObjectCard(
                            onTap: () => context.push('/support/${t.id}'),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      child: Text(t.subject ?? '—',
                                          style: ColiTripTypography.cardTitle),
                                    ),
                                    const SizedBox(width: ColiTripSpacing.s8),
                                    ColiTripStatusBadge(
                                      label: s.supportStatusLabel(t.status),
                                      tone: statusTone(t.status),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: ColiTripSpacing.s12),
                                Row(
                                  children: [
                                    const Icon(LucideIcons.tag,
                                        size: ColiTripIconSizes.inline,
                                        color: ColiTripColors.inkTertiary),
                                    const SizedBox(width: ColiTripSpacing.s4),
                                    Expanded(
                                      child: Text(
                                        t.category != null
                                            ? s.supportCategoryLabel(t.category!)
                                            : '—',
                                        style: ColiTripTypography.bodySmall,
                                      ),
                                    ),
                                    Text(Fmt.date(t.createdAt, locale),
                                        style: ColiTripTypography.caption),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      },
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

class _NewTicketBar extends StatelessWidget {
  const _NewTicketBar({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.appBackground,
        border: Border(top: ColiTripBorders.subtle),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(ColiTripSpacing.screenHMargin,
              ColiTripSpacing.s12, ColiTripSpacing.screenHMargin, ColiTripSpacing.s12),
          child: ColiTripPrimaryButton(
            label: s.newTicket,
            icon: LucideIcons.plus,
            onPressed: onTap,
          ),
        ),
      ),
    );
  }
}

class _EmptyTickets extends StatelessWidget {
  const _EmptyTickets({required this.onCreate});

  final VoidCallback onCreate;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColiTripEmptyState(
      icon: LucideIcons.lifeBuoy,
      title: s.noTicketsTitle,
      message: s.noTicketsSubtitle,
      actionLabel: s.newTicket,
      onAction: onCreate,
    );
  }
}

class _TicketSkeleton extends StatelessWidget {
  const _TicketSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(ColiTripSpacing.screenHMargin,
          ColiTripSpacing.s16, ColiTripSpacing.screenHMargin, ColiTripSpacing.s24),
      children: List.generate(
        4,
        (_) => const Padding(
          padding: EdgeInsets.only(bottom: ColiTripSpacing.s12),
          child: ColiTripObjectCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(child: ColiTripSkeleton(height: 14)),
                    SizedBox(width: ColiTripSpacing.s12),
                    ColiTripSkeleton(width: 64, height: 20),
                  ],
                ),
                SizedBox(height: ColiTripSpacing.s16),
                ColiTripSkeleton(width: 160, height: 12),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
