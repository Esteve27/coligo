/// Design system **ColiTrip** — « Ligne claire » (PHASE 91-A3).
///
/// Point d'entrée public unique. Importer :
/// `import 'package:coligo_mobile/shared/design_system/colitrip_design_system.dart';`
///
/// Ce système est la cible de la refonte mobile. Il coexiste temporairement
/// avec les composants historiques `Coligo*` (voir README, stratégie de
/// migration) ; le thème global n'est pas encore basculé (migration 91-B+).
library colitrip_design_system;

// Fondations (tokens)
export 'foundations/colitrip_borders.dart';
export 'foundations/colitrip_breakpoints.dart';
export 'foundations/colitrip_colors.dart';
export 'foundations/colitrip_control_sizes.dart';
export 'foundations/colitrip_elevation.dart';
export 'foundations/colitrip_icon_sizes.dart';
export 'foundations/colitrip_motion.dart';
export 'foundations/colitrip_opacity.dart';
export 'foundations/colitrip_radius.dart';
export 'foundations/colitrip_spacing.dart';
export 'foundations/colitrip_tone.dart';
export 'foundations/colitrip_typography.dart';

// Thème
export 'theme/colitrip_theme.dart';

// Composants
export 'components/buttons/colitrip_buttons.dart';
export 'components/cards/colitrip_cards.dart';
export 'components/data_display/colitrip_badges.dart';
export 'components/data_display/colitrip_financial.dart';
export 'components/data_display/colitrip_route.dart';
export 'components/feedback/colitrip_feedback.dart';
export 'components/inputs/colitrip_fields.dart';
export 'components/layout/colitrip_layout.dart';
export 'components/navigation/colitrip_navigation.dart';
