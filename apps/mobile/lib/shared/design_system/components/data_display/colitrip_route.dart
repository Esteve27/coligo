import 'package:flutter/material.dart';

import '../../foundations/colitrip_colors.dart';
import '../../foundations/colitrip_spacing.dart';
import '../../foundations/colitrip_typography.dart';

/// État d'un nœud de trajet / d'une étape.
enum ColiTripNodeState { future, active, done }

/// Un point du trajet (départ, étape, arrivée).
class ColiTripRoutePoint {
  const ColiTripRoutePoint({
    required this.label,
    this.sublabel,
    this.state = ColiTripNodeState.future,
  });

  /// Ville / lieu (peut être long — jamais tronqué en vertical).
  final String label;

  /// Complément (pays, date). Optionnel.
  final String? sublabel;
  final ColiTripNodeState state;
}

Color _nodeColor(ColiTripNodeState s) => switch (s) {
      ColiTripNodeState.done => ColiTripColors.progressCyan,
      ColiTripNodeState.active => ColiTripColors.brandPrimary,
      ColiTripNodeState.future => ColiTripColors.borderStrong,
    };

/// **Ligne claire** — signature visuelle de ColiTrip : la ligne du trajet A→B
/// (avec étapes éventuelles). Aucune logique métier (juste des points + états).
///
/// [orientation] :
///  - horizontale → aperçu compact (en-tête de carte trajet) ;
///  - verticale → détail lisible, supporte les longs noms de villes.
class ColiTripRouteLine extends StatelessWidget {
  const ColiTripRouteLine({
    super.key,
    required this.points,
    this.orientation = Axis.horizontal,
  });

  final List<ColiTripRoutePoint> points;
  final Axis orientation;

  String get _semanticSummary =>
      'Trajet : ${points.map((p) => p.label).join(' vers ')}';

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: _semanticSummary,
      child: orientation == Axis.horizontal
          ? _buildHorizontal()
          : _buildVertical(),
    );
  }

  Widget _buildHorizontal() {
    final children = <Widget>[];
    for (var i = 0; i < points.length; i++) {
      children.add(_node(points[i].state));
      if (i < points.length - 1) {
        children.add(Expanded(child: _connector(points[i + 1].state)));
      }
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(children: children),
        const SizedBox(height: ColiTripSpacing.s8),
        Row(
          children: [
            Expanded(
              child: _label(points.first, align: TextAlign.start),
            ),
            Expanded(
              child: _label(points.last, align: TextAlign.end),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildVertical() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < points.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  children: [
                    _node(points[i].state),
                    if (i < points.length - 1)
                      Expanded(
                        child: Container(
                          width: 2,
                          margin: const EdgeInsets.symmetric(vertical: 2),
                          color: _nodeColor(points[i + 1].state)
                              .withValues(alpha: 0.5),
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: ColiTripSpacing.s12),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(
                      bottom: i < points.length - 1 ? ColiTripSpacing.s16 : 0,
                    ),
                    child: _label(points[i], align: TextAlign.start),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _node(ColiTripNodeState state) {
    final color = _nodeColor(state);
    return Container(
      width: 14,
      height: 14,
      decoration: BoxDecoration(
        color: state == ColiTripNodeState.future
            ? ColiTripColors.surfacePrimary
            : color,
        shape: BoxShape.circle,
        border: Border.all(color: color, width: 2),
      ),
    );
  }

  Widget _connector(ColiTripNodeState nextState) => Container(
        height: 2,
        margin: const EdgeInsets.symmetric(horizontal: 2),
        color: _nodeColor(nextState).withValues(alpha: 0.5),
      );

  Widget _label(ColiTripRoutePoint p, {required TextAlign align}) {
    return Column(
      crossAxisAlignment: align == TextAlign.end
          ? CrossAxisAlignment.end
          : CrossAxisAlignment.start,
      children: [
        Text(p.label, style: ColiTripTypography.labelLarge, textAlign: align),
        if (p.sublabel != null)
          Text(p.sublabel!, style: ColiTripTypography.caption, textAlign: align),
      ],
    );
  }
}

/// Une étape de timeline générique.
class ColiTripTimelineStep {
  const ColiTripTimelineStep({
    required this.title,
    this.subtitle,
    this.state = ColiTripNodeState.future,
  });

  final String title;
  final String? subtitle;
  final ColiTripNodeState state;
}

/// Timeline verticale générique (suivi). Aucune logique de réservation :
/// on lui passe des étapes déjà résolues.
class ColiTripTimeline extends StatelessWidget {
  const ColiTripTimeline({super.key, required this.steps});

  final List<ColiTripTimelineStep> steps;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < steps.length; i++)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Column(
                  children: [
                    _dot(steps[i].state),
                    if (i < steps.length - 1)
                      Expanded(
                        child: Container(
                          width: 2,
                          margin: const EdgeInsets.symmetric(vertical: 2),
                          color: ColiTripColors.borderSubtle,
                        ),
                      ),
                  ],
                ),
                const SizedBox(width: ColiTripSpacing.s12),
                Expanded(
                  child: Padding(
                    padding: EdgeInsets.only(
                      bottom: i < steps.length - 1 ? ColiTripSpacing.s20 : 0,
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          steps[i].title,
                          style: ColiTripTypography.cardTitle.copyWith(
                            color: steps[i].state == ColiTripNodeState.future
                                ? ColiTripColors.inkTertiary
                                : ColiTripColors.inkPrimary,
                          ),
                        ),
                        if (steps[i].subtitle != null)
                          Text(steps[i].subtitle!,
                              style: ColiTripTypography.bodySmall),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _dot(ColiTripNodeState state) {
    final color = _nodeColor(state);
    final done = state == ColiTripNodeState.done;
    return Container(
      width: 22,
      height: 22,
      decoration: BoxDecoration(
        color: state == ColiTripNodeState.future
            ? ColiTripColors.surfacePrimary
            : color.withValues(alpha: done ? 1 : 0.15),
        shape: BoxShape.circle,
        border: Border.all(color: color, width: 2),
      ),
      child: done
          ? const Icon(Icons.check, size: 12, color: ColiTripColors.inkInverse)
          : null,
    );
  }
}
