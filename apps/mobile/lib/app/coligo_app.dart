import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../shared/ui/coligo_ui.dart';
import 'providers.dart';
import 'router.dart';
import 'theme.dart';

/// Application ColiGo (Android + iOS). Compte unique, thème aligné sur le web.
class ColiGoApp extends ConsumerWidget {
  const ColiGoApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final router = ref.watch(routerProvider);
    final locale = ref.watch(localeProvider);

    return MaterialApp.router(
      title: 'ColiTrip',
      debugShowCheckedModeBanner: false,
      theme: ColiGoTheme.light,
      locale: locale,
      supportedLocales: const [Locale('fr'), Locale('en')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      routerConfig: router,
      // Largeur de contenu bornée + centrée (desktop Chrome / grandes tablettes),
      // plein écran sur mobile. Gouttières remplies par le fond ColiGo.
      builder: (context, child) => ColoredBox(
        color: ColiGoTheme.scaffoldBg,
        child: ResponsiveCenter(child: child ?? const SizedBox.shrink()),
      ),
    );
  }
}
