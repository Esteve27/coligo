import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/kyc_status.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/state_views.dart';
import 'kyc_submit_screen.dart';

/// Vérification d'identité (KYC). Lit le statut (`GET /kyc/me`) et permet la
/// **soumission native** (upload multipart `/kyc/uploads` + `/kyc/submit`) via
/// [KycSubmitScreen]. Le web reste disponible en repli. Séparé de l'édition de
/// profil. Réf. web `/kyc`.
class KycScreen extends ConsumerWidget {
  const KycScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final verifiedProfile = ref.watch(sessionProvider).user?.isKycVerified ?? false;
    final kyc = ref.watch(kycStatusProvider);

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.verifyIdentity,
            subtitle: s.tr('Vérification requise pour publier des trajets.',
                'Verification required to publish trips.'),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () => ref.refresh(kycStatusProvider.future),
              child: kyc.when(
                loading: () => const LoadingView(),
                error: (_, __) => ErrorStateView(
                  message: s.loadError,
                  onRetry: () => ref.invalidate(kycStatusProvider),
                ),
                data: (model) => _KycBody(
                  model: model,
                  verifiedProfile: verifiedProfile,
                  kycUri: ref.watch(appConfigProvider).kycUri,
                ),
              ),
            ),
          ),
        ],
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

  /// URL de la page de vérification web ColiTrip (upload de document web-only).
  final Uri kycUri;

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
    final verified = verifiedProfile || model.status == 'approved';
    final pendingReview =
        model.status == 'pending' || model.status == 'under_review';
    final showSubmitHint = !verified;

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
        if (!verified) ...[
          const SizedBox(height: 16),
          const _StepsCard(),
        ],
        if (showSubmitHint) ...[
          const SizedBox(height: 12),
          ColigoInfoBanner(
            text: s.tr(
              'Ajoutez vos documents depuis l’app : ils seront examinés par l’équipe ColiTrip avant validation.',
              'Add your documents in the app: they will be reviewed by the ColiTrip team before approval.',
            ),
          ),
        ],
        const SizedBox(height: 20),
        if (!verified && !pendingReview) ...[
          ColigoPrimaryButton(
            label: s.tr('Commencer la vérification', 'Start verification'),
            icon: LucideIcons.shieldCheck,
            onPressed: () => _startNativeVerification(context),
          ),
          const SizedBox(height: 8),
          Center(
            child: TextButton(
              onPressed: () => _verifyOnWeb(context),
              child: Text(s.tr(
                  'Ou effectuer la vérification sur le web', 'Or verify on the web')),
            ),
          ),
          const SizedBox(height: 4),
        ],
        ColigoSecondaryButton(
          label: s.tr('Contacter l’assistance', 'Contact support'),
          icon: LucideIcons.lifeBuoy,
          onPressed: () => context.push('/support'),
        ),
      ],
    );
  }

  /// Ouvre l'écran de **soumission KYC native** (upload multipart + submit).
  void _startNativeVerification(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => const KycSubmitScreen()),
    );
  }

  /// Repli : ouvre la page de vérification web ColiTrip dans le navigateur.
  /// On ne simule aucune validation et on ne stocke aucun document. Si
  /// l'ouverture échoue, un dialogue clair renvoie vers le site web.
  Future<void> _verifyOnWeb(BuildContext context) async {
    var opened = false;
    try {
      opened = await launchUrl(kycUri, mode: LaunchMode.externalApplication);
    } catch (_) {
      opened = false;
    }
    if (!opened && context.mounted) {
      _showVerifyInfo(context);
    }
  }

  /// Dialogue de repli : explique que la vérification se fait sur le web ColiTrip
  /// et affiche l'URL attendue (copiable) si l'ouverture automatique a échoué.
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
            const SizedBox(height: 14),
            Text(
              s.tr('Ouvrez cette adresse dans votre navigateur :',
                  'Open this address in your browser:'),
              style: const TextStyle(
                  fontSize: 12.5, color: ColiGoTheme.textMuted),
            ),
            const SizedBox(height: 6),
            SelectableText(
              kycUri.toString(),
              style: const TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w700,
                color: ColiGoTheme.primary,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(s.tr('Compris', 'Got it')),
          ),
        ],
      ),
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

/// Explication des étapes de vérification (UI informative).
class _StepsCard extends StatelessWidget {
  const _StepsCard();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final steps = <(IconData, String, String)>[
      (
        LucideIcons.idCard,
        s.tr('Préparez une pièce d’identité', 'Prepare an ID document'),
        s.tr('Carte d’identité, passeport ou permis en cours de validité.',
            'A valid ID card, passport or driver’s license.'),
      ),
      (
        LucideIcons.upload,
        s.tr('Ajoutez vos documents', 'Add your documents'),
        s.tr('Recto (et verso si besoin) + une photo de vous avec la pièce.',
            'Front (and back if needed) + a photo of you holding the ID.'),
      ),
      (
        LucideIcons.shieldCheck,
        s.tr('Vérification et validation', 'Review and approval'),
        s.tr('Votre statut se met à jour ici après examen de votre dossier.',
            'Your status updates here once your submission is reviewed.'),
      ),
    ];

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: ColiGoTheme.surface,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusCard),
        border: Border.all(color: ColiGoTheme.border),
        boxShadow: ColiGoTheme.cardShadow,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            s.tr('Comment vérifier votre identité', 'How to verify your identity'),
            style: const TextStyle(
              fontWeight: FontWeight.w900,
              fontSize: 14.5,
              color: ColiGoTheme.textStrong,
            ),
          ),
          const SizedBox(height: 14),
          for (var i = 0; i < steps.length; i++) ...[
            if (i > 0) const SizedBox(height: 14),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 32,
                  height: 32,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: ColiGoTheme.primary.withValues(alpha: 0.10),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    '${i + 1}',
                    style: const TextStyle(
                      color: ColiGoTheme.primary,
                      fontWeight: FontWeight.w900,
                      fontSize: 13,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        steps[i].$2,
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 13.5,
                          color: ColiGoTheme.textStrong,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        steps[i].$3,
                        style: const TextStyle(
                            color: ColiGoTheme.textMuted,
                            fontSize: 12.5,
                            height: 1.4),
                      ),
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
