import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/kyc_status.dart';
import '../../shared/widgets/state_views.dart';

/// Vérification d'identité (KYC) — **statut en lecture** dans cette phase
/// (`GET /kyc/me`). La soumission de pièce reste sur le web (upload multipart
/// hors périmètre mobile ici). Séparé de l'édition de profil. Réf. web `/kyc`.
class KycScreen extends ConsumerWidget {
  const KycScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final verifiedProfile = ref.watch(sessionProvider).user?.isKycVerified ?? false;
    final kyc = ref.watch(kycStatusProvider);

    return Scaffold(
      appBar: AppBar(title: Text(s.verifyIdentity)),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(kycStatusProvider.future),
        child: kyc.when(
          loading: () => const LoadingView(),
          error: (_, __) => ErrorStateView(
            message: s.loadError,
            onRetry: () => ref.invalidate(kycStatusProvider),
          ),
          data: (model) =>
              _KycBody(model: model, verifiedProfile: verifiedProfile),
        ),
      ),
    );
  }
}

class _KycBody extends StatelessWidget {
  const _KycBody({required this.model, required this.verifiedProfile});

  final KycStatusModel model;
  final bool verifiedProfile;

  ({Color color, IconData icon}) _visual() {
    if (verifiedProfile || model.status == 'approved') {
      return (color: ColiGoTheme.success, icon: LucideIcons.shieldCheck);
    }
    switch (model.status) {
      case 'pending':
      case 'under_review':
        return (color: ColiGoTheme.primary, icon: LucideIcons.clock);
      case 'rejected':
        return (color: ColiGoTheme.danger, icon: LucideIcons.shieldX);
      default:
        return (color: ColiGoTheme.textMuted, icon: LucideIcons.shieldAlert);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final v = _visual();
    final showSubmitHint = !(verifiedProfile || model.status == 'approved');

    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            color: ColiGoTheme.surface,
            borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            border: Border.all(color: ColiGoTheme.border),
            boxShadow: ColiGoTheme.softShadow,
          ),
          child: Column(
            children: [
              CircleAvatar(
                radius: 30,
                backgroundColor: v.color.withValues(alpha: 0.12),
                child: Icon(v.icon, color: v.color, size: 30),
              ),
              const SizedBox(height: 14),
              Text(
                s.kycStatusLabel(model.status, verifiedProfile: verifiedProfile),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: ColiGoTheme.textStrong,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                s.kycExplanation(model.status, verifiedProfile: verifiedProfile),
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: ColiGoTheme.textMuted,
                  fontSize: 14,
                  height: 1.5,
                ),
              ),
            ],
          ),
        ),
        if (model.hasSubmission) ...[
          const SizedBox(height: 12),
          _InfoCard(
            children: [
              if (model.createdAt != null)
                _row(s.kycSubmittedOn, Fmt.date(model.createdAt, locale)),
              if (model.reviewedAt != null)
                _row(s.kycReviewedOn, Fmt.date(model.reviewedAt, locale)),
              if (model.status == 'rejected' &&
                  model.rejectionReason?.isNotEmpty == true)
                _row(s.kycRejectionReason, model.rejectionReason!),
            ],
          ),
        ],
        if (showSubmitHint) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: const Color(0xFFEAF4FF),
              borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
            ),
            child: Row(
              children: [
                const Icon(LucideIcons.info, size: 18, color: ColiGoTheme.primary),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    s.kycSubmitOnWeb,
                    style: const TextStyle(
                        color: ColiGoTheme.textStrong, fontSize: 13, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _row(String label, String value) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 5),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: 120,
              child: Text(label,
                  style: const TextStyle(
                      color: ColiGoTheme.textMuted, fontSize: 13)),
            ),
            Expanded(
              child: Text(value,
                  style: const TextStyle(
                      color: ColiGoTheme.textStrong,
                      fontSize: 13,
                      fontWeight: FontWeight.w600)),
            ),
          ],
        ),
      );
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({required this.children});
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
      ),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
    );
  }
}
