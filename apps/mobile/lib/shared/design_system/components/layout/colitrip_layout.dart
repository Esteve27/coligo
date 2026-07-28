import 'package:flutter/widgets.dart';

import '../../foundations/colitrip_control_sizes.dart';
import '../../foundations/colitrip_spacing.dart';

/// Contenu centré à largeur maximale (PHASE 91-A3). Sur écran large, l'app
/// garde un rendu téléphone premium ; la marge horizontale reste constante.
class ColiTripContentWrapper extends StatelessWidget {
  const ColiTripContentWrapper({
    super.key,
    required this.child,
    this.horizontalMargin = ColiTripSpacing.screenHMargin,
    this.maxWidth = ColiTripControlSizes.maxContentWidth,
  });

  final Widget child;
  final double horizontalMargin;
  final double maxWidth;

  @override
  Widget build(BuildContext context) {
    return Align(
      alignment: Alignment.topCenter,
      child: ConstrainedBox(
        constraints: BoxConstraints(maxWidth: maxWidth),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: horizontalMargin),
          child: child,
        ),
      ),
    );
  }
}

/// Espace vertical standard entre sections.
class ColiTripGap extends StatelessWidget {
  const ColiTripGap({
    super.key,
    this.size = ColiTripSpacing.sectionGap,
    this.horizontal = false,
  });

  final double size;
  final bool horizontal;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: horizontal ? null : size,
        width: horizontal ? size : null,
      );
}
