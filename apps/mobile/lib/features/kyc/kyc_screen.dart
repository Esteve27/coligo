import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/providers.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/kyc_status.dart';
import 'kyc_submit_screen.dart';

/// Vérification d'identité (PHASE 91-G) — refonte « Ligne claire ». Lit le statut
/// (`GET /kyc/me`) et permet la soumission native ([KycSubmitScreen]) ou le repli
/// web. **Workflow KYC inchangé.** Répond à : statut ? pourquoi ? prochaine étape ?
class KycScreen extends ConsumerWidget {
  const KycScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final verifiedProfile =
        ref.watch(sessionProvider).user?.isKycVerified ?? false;
    final kyc = ref.watch(kycStatusProvider);

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.verifyIdentity,
              subtitle: s.tr('Vérification requise pour publier des trajets.',
                  'Verification required to publish trips.'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: kyc.when(
                loading: () => const ColiTripLoader(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref.invalidate(kycStatusProvider),
                  retryLabel: s.retry,
                ),
                data: (model) => RefreshIndicator(
                  onRefresh: () => ref.refresh(kycStatusProvider.future),
                  child: _KycBody(
                    model: model,
                    verifiedProfile: verifiedProfile,
                    kycUri: ref.watch(appConfigProvider).kycUri,
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _KycBody extends StatelessWidget {
  const _KycBody({
    required this.model,
    required this.verifiedProfile,
    required this.kycUri,
  });

  final KycStatusModel model;
  final bool verifiedProfile;
  final Uri kycUri;

  ({ColiTripTone tone, IconData icon}) _visual() {
    if (verifiedProfile || model.status == 'approved') {
      return (tone: ColiTripTone.success, icon: LucideIcons.shieldCheck);
    }
    switch (model.status) {
      case 'pending':
      case 'under_review':
        return (tone: ColiTripTone.brand, icon: LucideIcons.clock);
      case 'rejected':
        return (tone: ColiTripTone.danger, icon: LucideIcons.shieldX);
      default:
        return (tone: ColiTripTone.neutral, icon: LucideIcons.shieldAlert);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final v = _visual();
    final verified = verifiedProfile || model.status == 'approved';
    final pendingReview =
        model.status == 'pending' || model.status == 'under_review';

    return ListView(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s16,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s32,
      ),
      children: [
        // Statut clair + explication.
        ColiTripObjectCard(
          child: Column(
            children: [
              Container(
                width: 64,
                height: 64,
                alignment: Alignment.center,
                decoration: BoxDecoration(color: v.tone.soft, shape: BoxShape.circle),
                child: Icon(v.icon, color: v.tone.strong, size: 30),
              ),
              const SizedBox(height: ColiTripSpacing.s12),
              Text(
                s.kycStatusLabel(model.status, verifiedProfile: verifiedProfile),
                textAlign: TextAlign.center,
                style: ColiTripTypography.sectionTitle,
              ),
              const SizedBox(height: ColiTripSpacing.s8),
              Text(
                s.kycExplanation(model.status, verifiedProfile: verifiedProfile),
                textAlign: TextAlign.center,
                style: ColiTripTypography.bodyMedium,
              ),
            ],
          ),
        ),

        if (model.hasSubmission) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          ColiTripSection(
            title: s.tr('Votre dossier', 'Your submission'),
            child: Column(
              children: [
                if (model.createdAt != null)
                  _Row(label: s.kycSubmittedOn, value: Fmt.date(model.createdAt, locale)),
                if (model.reviewedAt != null)
                  _Row(label: s.kycReviewedOn, value: Fmt.date(model.reviewedAt, locale)),
                if (model.status == 'rejected' &&
                    model.rejectionReason?.isNotEmpty == true)
                  _Row(label: s.kycRejectionReason, value: model.rejectionReason!),
              ],
            ),
          ),
        ],

        if (!verified) ...[
          const SizedBox(height: ColiTripSpacing.s24),
          const _StepsSection(),
          const SizedBox(height: ColiTripSpacing.s16),
          ColiTripBanner.info(s.tr(
            'Ajoutez vos documents depuis l’app : ils seront examinés par l’équipe ColiTrip avant validation.',
            'Add your documents in the app: they will be reviewed by the ColiTrip team before approval.',
          )),
        ],

        const SizedBox(height: ColiTripSpacing.s24),
        // CTA contextuel unique (aucun si validé ; aucun si examen en cours).
        if (!verified && !pendingReview) ...[
          ColiTripPrimaryButton(
            label: s.tr('Commencer la vérification', 'Start verification'),
            icon: LucideIcons.shieldCheck,
            onPressed: () => _startNativeVerification(context),
          ),
          const SizedBox(height: ColiTripSpacing.s8),
          ColiTripTertiaryButton(
            label: s.tr('Ou effectuer la vérification sur le web', 'Or verify on the web'),
            onPressed: () => _verifyOnWeb(context),
            expanded: true,
          ),
          const SizedBox(height: ColiTripSpacing.s8),
        ],
        ColiTripSecondaryButton(
          label: s.tr('Contacter l’assistance', 'Contact support'),
          icon: LucideIcons.lifeBuoy,
          onPressed: () => context.push('/support'),
        ),
      ],
    );
  }

  void _startNativeVerification(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const KycSubmitScreen()),
    );
  }

  Future<void> _verifyOnWeb(BuildContext context) async {
    var opened = false;
    try {
      opened = await launchUrl(kycUri, mode: LaunchMode.externalApplication);
    } catch (_) {
      opened = false;
    }
    if (!opened && context.mounted) _showVerifyInfo(context);
  }

  void _showVerifyInfo(BuildContext context) {
    final s = AppStrings.of(context);
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(s.tr('Vérification sur le web', 'Verification on the web')),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(s.kycSubmitOnWeb),
            const SizedBox(height: ColiTripSpacing.s12),
            Text(
              s.tr('Ouvrez cette adresse dans votre navigateur :',
                  'Open this address in your browser:'),
              style: ColiTripTypography.bodySmall,
            ),
            const SizedBox(height: ColiTripSpacing.s4),
            SelectableText(kycUri.toString(),
                style: ColiTripTypography.labelMedium
                    .copyWith(color: ColiTripColors.brandPrimary)),
          ],
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: Text(s.tr('Compris', 'Got it'))),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
              width: 120,
              child: Text(label, style: ColiTripTypography.bodySmall)),
          Expanded(child: Text(value, style: ColiTripTypography.labelLarge)),
        ],
      ),
    );
  }
}

/// Étapes de vérification (informatif).
class _StepsSection extends StatelessWidget {
  const _StepsSection();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final steps = <(String, String)>[
      (
        s.tr('Préparez une pièce d’identité', 'Prepare an ID document'),
        s.tr('Carte d’identité, passeport ou permis en cours de validité.',
            'A valid ID card, passport or driver’s license.'),
      ),
      (
        s.tr('Ajoutez vos documents', 'Add your documents'),
        s.tr('Recto (et verso si besoin) + une photo de vous avec la pièce.',
            'Front (and back if needed) + a photo of you holding the ID.'),
      ),
      (
        s.tr('Vérification et validation', 'Review and approval'),
        s.tr('Votre statut se met à jour ici après examen de votre dossier.',
            'Your status updates here once your submission is reviewed.'),
      ),
    ];

    return ColiTripSection(
      title: s.tr('Comment vérifier votre identité', 'How to verify your identity'),
      child: Column(
        children: [
          for (var i = 0; i < steps.length; i++) ...[
            if (i > 0) const SizedBox(height: ColiTripSpacing.s16),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 32,
                  height: 32,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: ColiTripColors.brandPrimarySoft,
                    shape: BoxShape.circle,
                  ),
                  child: Text('${i + 1}',
                      style: ColiTripTypography.labelMedium
                          .copyWith(color: ColiTripColors.brandPrimary)),
                ),
                const SizedBox(width: ColiTripSpacing.s12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(steps[i].$1, style: ColiTripTypography.labelLarge),
                      const SizedBox(height: 2),
                      Text(steps[i].$2, style: ColiTripTypography.bodySmall),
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
