import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../shared/design_system/colitrip_design_system.dart';
import '../shared/ui/coligo_ui.dart';
import 'providers.dart';
import 'router.dart';

/// Application ColiTrip (Android + iOS). Compte unique.
///
/// PHASE 91-B : le thème clair global est désormais [ColiTripTheme] (« Ligne
/// claire »), thème unique de l'app. Les écrans non encore migrés continuent de
/// fonctionner via les constantes `ColiGoTheme.*` (couche de compatibilité
/// temporaire, migration écran par écran en 91-C+).
class ColiGoApp extends ConsumerWidget {
  const ColiGoApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    final locale = ref.watch(localeProvider);

    return MaterialApp.router(
      title: 'ColiTrip',
      debugShowCheckedModeBanner: false,
      theme: ColiTripTheme.light,
      locale: locale,
      supportedLocales: const [Locale('fr'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routerConfig: router,
      // Largeur de contenu bornée + centrée (desktop Chrome / grandes tablettes),
      // plein écran sur mobile. Gouttières remplies par le fond d'application.
      builder: (context, child) => ColoredBox(
        color: ColiTripColors.appBackground,
        child: ResponsiveCenter(child: child ?? const SizedBox.shrink()),
      ),
    );
  }
}
