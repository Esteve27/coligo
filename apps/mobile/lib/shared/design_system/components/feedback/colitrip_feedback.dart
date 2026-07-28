import 'package:flutter/material.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_motion.dart';
import '../../foundations/colitrip_radius.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_tone.dart';
import '../../foundations/colitrip_typography.dart';
import '../buttons/colitrip_buttons.dart';

/// Bannière contextuelle (PHASE 91-A3). Fond doux, filet coloré, texte lisible.
///
/// Le [message] doit être un texte destiné à l'utilisateur : **ne jamais**
/// injecter une erreur backend brute.
class ColiTripBanner extends StatelessWidget {
  const ColiTripBanner({
    super.key,
    required this.message,
    required this.tone,
    required this.icon,
    this.title,
    this.onAction,
    this.actionLabel,
  });

  factory ColiTripBanner.info(String message, {String? title}) => ColiTripBanner(
        message: message,
        title: title,
        tone: ColiTripTone.info,
        icon: Icons.info_outline,
      );

  factory ColiTripBanner.success(String message, {String? title}) =>
      ColiTripBanner(
        message: message,
        title: title,
        tone: ColiTripTone.success,
        icon: Icons.check_circle_outline,
      );

  factory ColiTripBanner.warning(String message, {String? title}) =>
      ColiTripBanner(
        message: message,
        title: title,
        tone: ColiTripTone.warning,
        icon: Icons.warning_amber_rounded,
      );

  factory ColiTripBanner.error(String message, {String? title}) =>
      ColiTripBanner(
        message: message,
        title: title,
        tone: ColiTripTone.danger,
        icon: Icons.error_outline,
      );

  final String message;
  final String? title;
  final ColiTripTone tone;
  final IconData icon;
  final VoidCallback? onAction;
  final String? actionLabel;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      liveRegion: true,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: tone.soft,
          borderRadius: ColiTripRadius.lgAll,
          border: Border(left: BorderSide(color: tone.strong, width: 3)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(ColiTripSpacing.s16),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 20, color: tone.strong),
              const SizedBox(width: ColiTripSpacing.s12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (title != null)
                      Text(title!, style: ColiTripTypography.labelLarge),
                    Text(message, style: ColiTripTypography.bodySmall),
                    if (onAction != null && actionLabel != null)
                      Padding(
                        padding: const EdgeInsets.only(top: ColiTripSpacing.s8),
                        child: ColiTripTertiaryButton(
                          label: actionLabel!,
                          onPressed: onAction,
                        ),
                      ),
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

/// Snackbar unifié. [message] est un texte utilisateur, jamais une erreur brute.
void showColiTripSnack(
  BuildContext context,
  String message, {
  ColiTripTone tone = ColiTripTone.neutral,
}) {
  final messenger = ScaffoldMessenger.of(context);
  messenger.clearSnackBars();
  messenger.showSnackBar(
    SnackBar(
      content: Row(
        children: [
          Container(
            width: 8,
            height: 8,
            margin: const EdgeInsets.only(right: ColiTripSpacing.s12),
            decoration: BoxDecoration(color: tone.strong, shape: BoxShape.circle),
          ),
          Expanded(child: Text(message)),
        ],
      ),
    ),
  );
}

/// État vide (aucune donnée). Illustration sobre, message clair, action.
class ColiTripEmptyState extends StatelessWidget {
  const ColiTripEmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.message,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String? message;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(ColiTripSpacing.s32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: const BoxDecoration(
                color: ColiTripColors.surfaceSecondary,
                shape: BoxShape.circle,
              ),
              child: Icon(icon, size: 32, color: ColiTripColors.inkTertiary),
            ),
            const SizedBox(height: ColiTripSpacing.s20),
            Text(
              title,
              style: ColiTripTypography.sectionTitle,
              textAlign: TextAlign.center,
            ),
            if (message != null) ...[
              const SizedBox(height: ColiTripSpacing.s8),
              Text(
                message!,
                style: ColiTripTypography.bodyMedium,
                textAlign: TextAlign.center,
              ),
            ],
            if (onAction != null && actionLabel != null) ...[
              const SizedBox(height: ColiTripSpacing.s24),
              ColiTripSecondaryButton(
                label: actionLabel!,
                onPressed: onAction,
                expanded: false,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// État d'erreur récupérable. [message] reste orienté utilisateur.
class ColiTripErrorState extends StatelessWidget {
  const ColiTripErrorState({
    super.key,
    required this.title,
    this.message,
    this.onRetry,
    this.retryLabel = 'Réessayer',
  });

  final String title;
  final String? message;
  final VoidCallback? onRetry;
  final String retryLabel;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(ColiTripSpacing.s32),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 72,
              height: 72,
              decoration: const BoxDecoration(
                color: ColiTripColors.errorSoft,
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.cloud_off_outlined,
                  size: 32, color: ColiTripColors.error),
            ),
            const SizedBox(height: ColiTripSpacing.s20),
            Text(
              title,
              style: ColiTripTypography.sectionTitle,
              textAlign: TextAlign.center,
            ),
            if (message != null) ...[
              const SizedBox(height: ColiTripSpacing.s8),
              Text(
                message!,
                style: ColiTripTypography.bodyMedium,
                textAlign: TextAlign.center,
              ),
            ],
            if (onRetry != null) ...[
              const SizedBox(height: ColiTripSpacing.s24),
              ColiTripSecondaryButton(
                label: retryLabel,
                onPressed: onRetry,
                icon: Icons.refresh,
                expanded: false,
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Loader d'action centré (chargement d'un contenu).
class ColiTripLoader extends StatelessWidget {
  const ColiTripLoader({super.key, this.label});

  final String? label;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const SizedBox(
            width: 28,
            height: 28,
            child: CircularProgressIndicator(strokeWidth: 2.6),
          ),
          if (label != null) ...[
            const SizedBox(height: ColiTripSpacing.s12),
            Text(label!, style: ColiTripTypography.bodySmall),
          ],
        ],
      ),
    );
  }
}

/// Bloc squelette : pulsation douce (respecte « réduire les animations »).
class ColiTripSkeleton extends StatefulWidget {
  const ColiTripSkeleton({
    super.key,
    this.width,
    this.height = 16,
    this.radius = ColiTripRadius.sm,
  });

  final double? width;
  final double height;
  final double radius;

  @override
  State<ColiTripSkeleton> createState() => _ColiTripSkeletonState();
}

class _ColiTripSkeletonState extends State<ColiTripSkeleton>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1100),
  );

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (ColiTripMotion.reduced(context)) {
      _controller.stop();
      _controller.value = 0.5;
    } else if (!_controller.isAnimating) {
      _controller.repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return ExcludeSemantics(
      child: AnimatedBuilder(
        animation: _controller,
        builder: (context, _) {
          final t = 0.35 + (_controller.value * 0.25);
          return Container(
            width: widget.width,
            height: widget.height,
            decoration: BoxDecoration(
              color: ColiTripColors.borderSubtle.withValues(alpha: t),
              borderRadius: BorderRadius.circular(widget.radius),
            ),
          );
        },
      ),
    );
  }
}
