import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/wallet.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';

/// Portefeuille voyageur — **lecture seule**. `GET /payments/me/wallet`.
/// Aucun paiement, retrait ou payout depuis l'app (règle produit). Réf. web `/wallet`.
class WalletScreen extends ConsumerWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final wallet = ref.watch(walletProvider);

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(walletProvider.future),
        child: wallet.when(
          loading: () => ListView(children: const [LoadingView()]),
          error: (_, __) => RefreshableCenter(
            child: ErrorStateView(
              message: s.loadError,
              onRetry: () => ref.invalidate(walletProvider),
            ),
          ),
          data: (w) => ListView(
            padding: EdgeInsets.zero,
            children: [
              ColigoGradientHeader(
                title: s.wallet,
                showBack: true,
                leadingIcon: LucideIcons.wallet,
                trailing: _Balance(summary: w.summary),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: ColigoMetricCard(
                            label: s.walletPending,
                            value: Fmt.money(
                                w.summary.pendingUsd, w.summary.currency)!,
                            icon: LucideIcons.lock,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: ColigoMetricCard(
                            label: s.walletProcessing,
                            value: Fmt.money(w.summary.payoutProcessingUsd,
                                w.summary.currency)!,
                            icon: LucideIcons.clock,
                            iconColor: ColiGoTheme.accent,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: ColigoMetricCard(
                            label: s.walletPaidOut,
                            value: Fmt.money(
                                w.summary.paidOutUsd, w.summary.currency)!,
                            icon: LucideIcons.circleCheck,
                            iconColor: ColiGoTheme.success,
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: ColigoMetricCard(
                            label: s.walletGross,
                            value: Fmt.money(
                                w.summary.totalGrossUsd, w.summary.currency)!,
                            icon: LucideIcons.receipt,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 16),
                    ColigoInfoBanner(text: s.walletReadOnlyNote),
                    const SizedBox(height: 22),
                    ColigoSectionTitle(s.walletTransactions),
                    if (w.transactions.isEmpty)
                      Text(
                        s.walletNoTransactions,
                        style: const TextStyle(
                            color: ColiGoTheme.textMuted,
                            fontSize: 14,
                            height: 1.5),
                      )
                    else
                      ...w.transactions.map((t) => _TxnTile(txn: t)),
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

class _Balance extends StatelessWidget {
  const _Balance({required this.summary});
  final WalletSummary summary;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            s.walletAvailable,
            style: TextStyle(
                color: Colors.white.withValues(alpha: 0.9), fontSize: 12.5),
          ),
          const SizedBox(height: 4),
          Text(
            Fmt.money(summary.availableUsd, summary.currency)!,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 28,
              fontWeight: FontWeight.w900,
            ),
          ),
        ],
      ),
    );
  }
}

class _TxnTile extends StatelessWidget {
  const _TxnTile({required this.txn});
  final WalletTransaction txn;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final amount = Fmt.money(txn.amountUsd, txn.currency ?? 'USD') ?? '—';

    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: ColigoSectionCard(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 40,
              height: 40,
              decoration: BoxDecoration(
                color: ColiGoTheme.tintBlue,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(LucideIcons.arrowDownLeft,
                  color: ColiGoTheme.primary, size: 19),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(amount,
                      style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          color: ColiGoTheme.textStrong,
                          fontSize: 14.5)),
                  Text(Fmt.date(txn.createdAt, locale),
                      style: const TextStyle(
                          color: ColiGoTheme.textMuted, fontSize: 12)),
                ],
              ),
            ),
            ColigoStatusBadge.fromStatus(
                txn.status, s.paymentStatusLabel(txn.status)),
          ],
        ),
      ),
    );
  }
}
