import 'package:flutter/widgets.dart';

/// i18n FR/EN minimale pour le scaffold (sans génération de code).
///
/// Migration future recommandée : `flutter gen-l10n` avec des fichiers `.arb`
/// (`app_fr.arb`, `app_en.arb`). Ici on garde un simple sélecteur de langue basé
/// sur `Localizations.localeOf(context)` pour ne pas bloquer l'architecture.
class AppStrings {
  const AppStrings(this.locale);

  final Locale locale;

  static AppStrings of(BuildContext context) =>
      AppStrings(Localizations.localeOf(context));

  bool get isFr => locale.languageCode == 'fr';

  String tr(String fr, String en) => isFr ? fr : en;

  // Navigation basse (compte unique — identique pour tous).
  String get navHome => tr('Accueil', 'Home');
  String get navParcels => tr('Mes colis', 'My parcels');
  String get navTrips => tr('Mes trajets', 'My trips');
  String get navMessages => tr('Messages', 'Messages');
  String get navAccount => tr('Compte', 'Account');

  // Actions principales.
  String get sendParcel => tr('Envoyer un colis', 'Send a parcel');
  String get publishTrip => tr('Publier un trajet', 'Publish a trip');
  String get findTravelers => tr('Trouver des voyageurs', 'Find travelers');
  String get findSenders => tr('Trouver des expéditeurs', 'Find senders');

  // Compte.
  String get editInfo => tr('Modifier mes informations', 'Edit my information');
  String get verifyIdentity => tr('Vérifier mon identité', 'Verify my identity');
  String get wallet => tr('Portefeuille', 'Wallet');
  String get bookings => tr('Mes réservations', 'My bookings');
  String get notifications => tr('Notifications', 'Notifications');
  String get support => tr('Support', 'Support');
  String get legal => tr('Cadre légal', 'Legal');
  String get logout => tr('Se déconnecter', 'Log out');

  // Divers.
  String get comingSoon =>
      tr('Écran en préparation.', 'Screen under construction.');
}
