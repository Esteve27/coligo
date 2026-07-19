import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/wallet.dart';
import '../../shared/widgets/state_views.dart';
import '../../shared/widgets/status_chip.dart';

/// Portefeuille voyageur — **lecture seule**. `GET /payments/me/wallet`.
/// Aucun paiement, retrait ou payout depuis l'app (règle produit). Réf. web `/wallet`.
class WalletScreen extends ConsumerWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final wallet = ref.watch(walletProvider);

    return Scaffold(
      appBar: AppBar(title: Text(s.wallet)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(walletProvider.future),
        child: wallet.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(walletProvider),
          ),
          data: (w) => ListView(
            padding: const EdgeInsets.all(20),
            children: [
              _AvailableCard(summary: w.summary),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _MiniTile(
                      label: s.walletPending,
                      value: Fmt.money(w.summary.pendingUsd, w.summary.currency)!,
                      icon: LucideIcons.lock,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _MiniTile(
                      label: s.walletProcessing,
                      value: Fmt.money(
                          w.summary.payoutProcessingUsd, w.summary.currency)!,
                      icon: LucideIcons.clock,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: _MiniTile(
                      label: s.walletPaidOut,
                      value: Fmt.money(w.summary.paidOutUsd, w.summary.currency)!,
                      icon: LucideIcons.circleCheck,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _MiniTile(
                      label: s.walletGross,
                      value:
                          Fmt.money(w.summary.totalGrossUsd, w.summary.currency)!,
                      icon: LucideIcons.receipt,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 18),
              Text(
                s.walletTransactions,
                style: const TextStyle(
                  fontSize: 15,
                  fontWeight: FontWeight.w800,
                  color: ColiGoTheme.textStrong,
                ),
              ),
              const SizedBox(height: 10),
              if (w.transactions.isEmpty)
                Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Text(
                    s.walletNoTransactions,
                    style: const TextStyle(
                        color: ColiGoTheme.textMuted, fontSize: 14, height: 1.5),
                  ),
                )
              else
                ...w.transactions.map((t) => _TxnTile(txn: t)),
              const SizedBox(height: 16),
              Row(
                children: [
                  const Icon(LucideIcons.info,
                      size: 15, color: ColiGoTheme.textMuted),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      s.walletReadOnlyNote,
                      style: const TextStyle(
                          color: ColiGoTheme.textMuted, fontSize: 12, height: 1.4),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AvailableCard extends StatelessWidget {
  const _AvailableCard({required this.summary});
  final WalletSummary summary;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [ColiGoTheme.primary, ColiGoTheme.secondary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            s.walletAvailable,
            style: const TextStyle(color: Colors.white70, fontSize: 13),
          ),
          const SizedBox(height: 6),
          Text(
            Fmt.money(summary.availableUsd, summary.currency)!,
            style: const TextStyle(
              color: Colors.white,
              fontSize: 30,
              fontWeight: FontWeight.w900,
            ),
          ),
        ],
      ),
    );
  }
}

class _MiniTile extends StatelessWidget {
  const _MiniTile({required this.label, required this.value, required this.icon});
  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: ColiGoTheme.primary),
          const SizedBox(height: 10),
          Text(value,
              style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: ColiGoTheme.textStrong)),
          const SizedBox(height: 2),
          Text(label,
              style: const TextStyle(
                  color: ColiGoTheme.textMuted, fontSize: 12)),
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

    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        leading: const Icon(LucideIcons.arrowDownLeft, color: ColiGoTheme.primary),
        title: Text(amount,
            style: const TextStyle(
                fontWeight: FontWeight.w800, color: ColiGoTheme.textStrong)),
        subtitle: Text(Fmt.date(txn.createdAt, locale),
            style: const TextStyle(color: ColiGoTheme.textMuted, fontSize: 12)),
        trailing: StatusChip(
          status: txn.status,
          label: s.paymentStatusLabel(txn.status),
        ),
      ),
    );
  }
}
