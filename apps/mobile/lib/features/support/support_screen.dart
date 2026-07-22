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
          ColigoPremiumHeader(
            title: s.support,
            subtitle: s.tr('Une question ? Nous sommes là pour vous aider.',
                'A question? We’re here to help.'),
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
                  final locale =
                      Localizations.localeOf(context).languageCode;
                  return ListView(
                    padding: const EdgeInsets.fromLTRB(16, 16, 16, 96),
                    children: [
                      const _SupportHelpSection(),
                      const SizedBox(height: 22),
                      ColigoSectionTitle(s.tr('Mes tickets', 'My tickets')),
                      if (items.isEmpty)
                        _EmptyTicketsCard(
                          onCreate: () => context.push('/support/new'),
                        )
                      else
                        ...items.map((t) => Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: ColigoSectionCard(
                                onTap: () => context.push('/support/${t.id}'),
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
                                        ColigoStatusBadge.fromStatus(t.status,
                                            s.supportStatusLabel(t.status)),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    Row(
                                      children: [
                                        const Icon(LucideIcons.tag,
                                            size: 13,
                                            color: ColiGoTheme.textMuted),
                                        const SizedBox(width: 5),
                                        Text(
                                          t.category != null
                                              ? s.supportCategoryLabel(
                                                  t.category!)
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
                            )),
                    ],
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

/// Bloc d'aide informatif (UI seule) : bandeau « Besoin d'aide ? » + sujets
/// fréquents. Chaque sujet ouvre le formulaire de ticket existant (aucune
/// logique métier ajoutée).
class _SupportHelpSection extends StatelessWidget {
  const _SupportHelpSection();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [Color(0xFFEAF3FF), Color(0xFFE7FBFF)],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            border: Border.all(color: ColiGoTheme.border),
          ),
          child: Row(
            children: [
              Container(
                width: 46,
                height: 46,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  boxShadow: ColiGoTheme.cardShadow,
                ),
                child: const Icon(LucideIcons.lifeBuoy,
                    color: ColiGoTheme.primary, size: 23),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      s.tr('Besoin d’aide ?', 'Need help?'),
                      style: const TextStyle(
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                        color: ColiGoTheme.textStrong,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      s.tr(
                          'Consultez un sujet fréquent ou ouvrez un ticket.',
                          'Browse a common topic or open a ticket.'),
                      style: const TextStyle(
                          color: ColiGoTheme.textMuted, fontSize: 12.5, height: 1.3),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        ColigoSectionTitle(s.tr('Sujets fréquents', 'Common topics')),
        ColigoSectionCard(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          child: Column(
            children: [
              _TopicRow(
                icon: LucideIcons.userCog,
                label: s.tr('Compte et profil', 'Account and profile'),
                onTap: () => context.push('/support/new'),
              ),
              const Divider(height: 1, indent: 54, color: ColiGoTheme.border),
              _TopicRow(
                icon: LucideIcons.calendarCheck,
                label: s.tr('Réservation et suivi', 'Booking and tracking'),
                onTap: () => context.push('/support/new'),
              ),
              const Divider(height: 1, indent: 54, color: ColiGoTheme.border),
              _TopicRow(
                icon: LucideIcons.creditCard,
                label: s.tr('Paiement et KYC', 'Payment and KYC'),
                onTap: () => context.push('/support/new'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _TopicRow extends StatelessWidget {
  const _TopicRow(
      {required this.icon, required this.label, required this.onTap});
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ColigoListTileCard(icon: icon, label: label, onTap: onTap);
  }
}

/// Carte compacte quand aucun ticket n'existe (évite un grand vide, garde un CTA).
class _EmptyTicketsCard extends StatelessWidget {
  const _EmptyTicketsCard({required this.onCreate});
  final VoidCallback onCreate;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColigoSectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(LucideIcons.inbox,
                  size: 18, color: ColiGoTheme.textMuted),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  s.noTicketsTitle,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14.5,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            s.noTicketsSubtitle,
            style: const TextStyle(
                color: ColiGoTheme.textMuted, fontSize: 13, height: 1.4),
          ),
          const SizedBox(height: 14),
          ColigoPrimaryButton(
            label: s.newTicket,
            icon: LucideIcons.plus,
            onPressed: onCreate,
          ),
        ],
      ),
    );
  }
}
