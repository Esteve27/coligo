import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/wallet.dart';
import '../../shared/status/status_tone.dart';

/// Portefeuille (PHASE 91-G) — **lecture seule**. `GET /payments/me/wallet`.
/// Aucun paiement, retrait ou payout depuis l'app (règle produit inchangée).
class WalletScreen extends ConsumerWidget {
  const WalletScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final wallet = ref.watch(walletProvider);

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.wallet,
              subtitle: s.tr('Vos gains et versements.', 'Your earnings and payouts.'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: wallet.when(
                loading: () => const _WalletSkeleton(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(walletProvider),
                  retryLabel: s.retry,
                ),
                data: (w) => RefreshIndicator(
                  onRefresh: () => ref.refresh(walletProvider.future),
                  child: _WalletBody(wallet: w),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _WalletBody extends StatelessWidget {
  const _WalletBody({required this.wallet});

  final Wallet wallet;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final sum = wallet.summary;

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s32,
      ),
      children: [
        // A — montant principal (gain disponible → ambre).
        ColiTripFinancialSurface(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(s.walletAvailable, style: ColiTripTypography.bodySmall),
              const SizedBox(height: ColiTripSpacing.s4),
              ColiTripAmount(
                value: _num(sum.availableUsd),
                currency: sum.currency,
                variant: ColiTripAmountVariant.hero,
                emphasis: ColiTripAmountEmphasis.gain,
              ),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),

        // B/C — détail des montants (séquestre, traitement, versé, encaissé).
        ColiTripSection(
          title: s.tr('Détail', 'Breakdown'),
          child: Column(
            children: [
              _AmountRow(label: s.walletPending, value: _money(sum.pendingUsd, sum.currency)),
              _AmountRow(
                  label: s.walletProcessing,
                  value: _money(sum.payoutProcessingUsd, sum.currency)),
              _AmountRow(label: s.walletPaidOut, value: _money(sum.paidOutUsd, sum.currency)),
              _AmountRow(label: s.walletGross, value: _money(sum.totalGrossUsd, sum.currency)),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),

        // E — explication des versements (lecture seule).
        const _HowEarningsWork(),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripBanner.info(s.walletReadOnlyNote),
        const SizedBox(height: ColiTripSpacing.s24),

        // D — historique.
        ColiTripSection(
          title: s.walletTransactions,
          child: wallet.transactions.isEmpty
              ? Text(s.walletNoTransactions, style: ColiTripTypography.bodyMedium)
              : Column(
                  children: [
                    for (final t in wallet.transactions) _TxnRow(txn: t),
                  ],
                ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        ColiTripSecondaryButton(
          label: s.tr('Une question sur un versement ?', 'A question about a payout?'),
          icon: LucideIcons.lifeBuoy,
          onPressed: () => context.push('/support'),
        ),
      ],
    );
  }

  static String _num(double? v) {
    if (v == null) return '0';
    return v == v.roundToDouble() ? v.toStringAsFixed(0) : v.toStringAsFixed(2);
  }

  static String _money(double? v, String currency) =>
      Fmt.money(v, currency) ?? '—';
}

class _AmountRow extends StatelessWidget {
  const _AmountRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        children: [
          Expanded(child: Text(label, style: ColiTripTypography.bodyMedium)),
          Text(value, style: ColiTripTypography.financialInline),
        ],
      ),
    );
  }
}

class _TxnRow extends StatelessWidget {
  const _TxnRow({required this.txn});

  final WalletTransaction txn;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            alignment: Alignment.center,
            decoration: const BoxDecoration(
              color: ColiTripColors.surfaceSecondary,
              shape: BoxShape.circle,
            ),
            child: const Icon(LucideIcons.arrowDownLeft,
                size: ColiTripIconSizes.inline, color: ColiTripColors.inkSecondary),
          ),
          const SizedBox(width: ColiTripSpacing.s12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(Fmt.money(txn.amountUsd, txn.currency ?? 'USD') ?? '—',
                    style: ColiTripTypography.labelLarge),
                Text(Fmt.date(txn.createdAt, locale),
                    style: ColiTripTypography.caption),
              ],
            ),
          ),
          ColiTripStatusBadge(
            label: s.paymentStatusLabel(txn.status),
            tone: statusTone(txn.status),
          ),
        ],
      ),
    );
  }
}

/// Explication du cycle des gains (séquestre → livraison → versement). UI seule.
class _HowEarningsWork extends StatelessWidget {
  const _HowEarningsWork();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final steps = <(IconData, String, String)>[
      (
        LucideIcons.lock,
        s.tr('Sous séquestre', 'In escrow'),
        s.tr('Le paiement de l’expéditeur est sécurisé au moment de la réservation.',
            'The sender’s payment is secured at booking time.'),
      ),
      (
        LucideIcons.packageCheck,
        s.tr('À la livraison', 'On delivery'),
        s.tr('Les fonds sont débloqués une fois la livraison confirmée par les codes.',
            'Funds are released once delivery is confirmed via the codes.'),
      ),
      (
        LucideIcons.banknote,
        s.tr('Versement', 'Payout'),
        s.tr('ColiTrip vous verse votre part. Aucun retrait manuel depuis l’app.',
            'ColiTrip pays out your share. No manual withdrawal from the app.'),
      ),
    ];

    return ColiTripSection(
      title: s.tr('Comment fonctionnent vos gains', 'How your earnings work'),
      child: Column(
        children: [
          for (var i = 0; i < steps.length; i++) ...[
            if (i > 0) const SizedBox(height: ColiTripSpacing.s16),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 34,
                  height: 34,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: ColiTripColors.brandPrimarySoft,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(steps[i].$1,
                      size: ColiTripIconSizes.inline,
                      color: ColiTripColors.brandPrimary),
                ),
                const SizedBox(width: ColiTripSpacing.s12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(steps[i].$2, style: ColiTripTypography.labelLarge),
                      const SizedBox(height: 2),
                      Text(steps[i].$3, style: ColiTripTypography.bodySmall),
                    ],
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _WalletSkeleton extends StatelessWidget {
  const _WalletSkeleton();

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s24,
      ),
      children: const [
        ColiTripSkeleton(height: 88, radius: ColiTripRadius.card),
        SizedBox(height: ColiTripSpacing.s24),
        ColiTripSkeleton(width: 120, height: 14),
        SizedBox(height: ColiTripSpacing.s16),
        ColiTripSkeleton(height: 12),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripSkeleton(height: 12),
        SizedBox(height: ColiTripSpacing.s12),
        ColiTripSkeleton(width: 180, height: 12),
      ],
    );
  }
}
