import 'package:flutter/widgets.dart';
import 'colitrip_colors.dart';

/// Tonalités sémantiques (PHASE 91-A3). La **logique de mapping** (quel statut
/// → quelle tonalité) reste métier et vit ailleurs ; ici on ne décrit que la
/// **présentation** : couleur forte (texte/icône) + fond doux.
enum ColiTripTone { neutral, brand, progress, success, warning, danger, info }

extension ColiTripToneColors on ColiTripTone {
  Color get strong => switch (this) {
        ColiTripTone.neutral => ColiTripColors.inkSecondary,
        ColiTripTone.brand => ColiTripColors.brandPrimary,
        ColiTripTone.progress => ColiTripColors.progressCyan,
        ColiTripTone.success => ColiTripColors.success,
        ColiTripTone.warning => ColiTripColors.warning,
        ColiTripTone.danger => ColiTripColors.error,
        ColiTripTone.info => ColiTripColors.info,
      };

  Color get soft => switch (this) {
        ColiTripTone.neutral => ColiTripColors.surfaceSecondary,
        ColiTripTone.brand => ColiTripColors.brandPrimarySoft,
        ColiTripTone.progress => ColiTripColors.progressCyanSoft,
        ColiTripTone.success => ColiTripColors.successSoft,
        ColiTripTone.warning => ColiTripColors.warningSoft,
        ColiTripTone.danger => ColiTripColors.errorSoft,
        ColiTripTone.info => ColiTripColors.infoSoft,
      };
}
