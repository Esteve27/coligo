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

  // Champs formulaires.
  String get firstName => tr('Prénom', 'First name');
  String get lastName => tr('Nom', 'Last name');
  String get email => tr('Email', 'Email');
  String get phone => tr('Téléphone', 'Phone');
  String get country => tr('Pays', 'Country');
  String get city => tr('Ville', 'City');
  String get password => tr('Mot de passe', 'Password');
  String get confirmPassword =>
      tr('Confirmer le mot de passe', 'Confirm password');
  String get optional => tr('facultatif', 'optional');

  // Validation.
  String get fieldRequired => tr('Champ requis.', 'Required field.');
  String get invalidEmail => tr('Email invalide.', 'Invalid email.');
  String get passwordTooShort =>
      tr('8 caractères minimum.', 'At least 8 characters.');
  String get passwordsMismatch => tr(
        'Les mots de passe ne correspondent pas.',
        'Passwords do not match.',
      );

  // Auth.
  String get login => tr('Se connecter', 'Log in');
  String get loginTitle => tr('Votre compte ColiGo', 'Your ColiGo account');
  String get loggingIn => tr('Connexion...', 'Logging in...');
  String get createAccount =>
      tr('Créer un compte ColiGo', 'Create a ColiGo account');
  String get registerTitle => tr('Un seul compte ColiGo', 'A single ColiGo account');
  String get registerSubtitle => tr(
        'Envoyez des colis et publiez des trajets avec le même compte.',
        'Send parcels and publish trips with the same account.',
      );
  String get creatingAccount => tr('Création...', 'Creating...');
  String get alreadyMember =>
      tr('Déjà membre ? Se connecter', 'Already a member? Log in');
  String get noAccountYet =>
      tr('Pas encore de compte ? Créer un compte', 'No account yet? Sign up');

  // Compte.
  String get coligoMember => tr('Membre ColiGo', 'ColiGo member');
  String get identityVerified => tr('Identité vérifiée', 'Identity verified');
  String get identityNotVerified =>
      tr('Identité non vérifiée', 'Identity not verified');

  // Édition profil.
  String get emailReadOnly =>
      tr('Email (non modifiable ici)', 'Email (not editable here)');
  String get save => tr('Enregistrer', 'Save');
  String get saving => tr('Enregistrement...', 'Saving...');
  String get profileUpdated =>
      tr('Informations mises à jour.', 'Information updated.');

  // Divers.
  String get retry => tr('Réessayer', 'Retry');
  String get comingSoon =>
      tr('Écran en préparation.', 'Screen under construction.');
}
