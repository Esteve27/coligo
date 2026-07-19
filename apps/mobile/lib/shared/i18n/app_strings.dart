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

  // Listes / états.
  String get loadError => tr(
        'Impossible de charger les données. Réessayez.',
        'Could not load data. Please retry.',
      );
  String get noParcelsTitle => tr('Aucun colis', 'No parcels yet');
  String get noParcelsSubtitle => tr(
        'Vos colis publiés apparaîtront ici. Créez votre premier envoi.',
        'Your published parcels will appear here. Create your first one.',
      );
  String get noTripsTitle => tr('Aucun trajet', 'No trips yet');
  String get noTripsSubtitle => tr(
        'Vos trajets publiés apparaîtront ici. Publiez votre premier trajet.',
        'Your published trips will appear here. Publish your first one.',
      );
  String get noTravelersTitle =>
      tr('Aucun trajet disponible', 'No available trips');
  String get noTravelersSubtitle => tr(
        'Aucun trajet publié par d’autres membres pour le moment.',
        'No trips published by other members yet.',
      );
  String get noSendersTitle => tr('Aucun colis disponible', 'No available parcels');
  String get noSendersSubtitle => tr(
        'Aucun colis publié par d’autres membres pour le moment.',
        'No parcels published by other members yet.',
      );

  // Actions génériques.
  String get createParcel => tr('Créer un colis', 'Create a parcel');
  String get createTrip => tr('Créer un trajet', 'Create a trip');
  String get viewDetails => tr('Voir détails', 'View details');
  String get bookingSoon => tr('Réservation bientôt', 'Booking soon');
  String get availableWeight => tr('Poids disponible', 'Available weight');
  String get pricePerKg => tr('Prix / kg', 'Price / kg');
  String get departureDate => tr('Date de départ', 'Departure date');
  String get arrivalDate => tr('Date d’arrivée', 'Arrival date');
  String get notes => tr('Notes', 'Notes');
  String get by => tr('Par', 'By');

  // Création colis.
  String get parcelTitle => tr('Titre du colis', 'Parcel title');
  String get category => tr('Catégorie', 'Category');
  String get description => tr('Description', 'Description');
  String get weightKgLabel => tr('Poids (kg)', 'Weight (kg)');
  String get declaredValue => tr('Valeur déclarée', 'Declared value');
  String get recipientName => tr('Nom du destinataire', 'Recipient name');
  String get recipientPhone => tr('Téléphone du destinataire', 'Recipient phone');
  String get complianceConfirm => tr(
        'Je confirme que le colis ne contient aucun objet interdit.',
        'I confirm the parcel contains no prohibited items.',
      );
  String get complianceRequired => tr(
        'Vous devez confirmer la conformité du colis.',
        'You must confirm the parcel compliance.',
      );
  String get parcelCreated => tr('Colis créé.', 'Parcel created.');

  // Création trajet.
  String get availableWeightKgLabel =>
      tr('Poids disponible (kg)', 'Available weight (kg)');
  String get customPriceLabel =>
      tr('Prix / kg personnalisé (USD, facultatif)',
          'Custom price / kg (USD, optional)');
  String get customPriceHint => tr(
        'Laissez vide pour le tarif ColiGo par défaut.',
        'Leave empty for the default ColiGo rate.',
      );
  String get tripCreated => tr('Trajet créé.', 'Trip created.');
  String get dateOrderError => tr(
        'La date d’arrivée doit suivre la date de départ.',
        'Arrival date must be on or after departure date.',
      );
  String get positiveNumberError =>
      tr('Entrez un nombre valide.', 'Enter a valid number.');

  // Statuts (colis / trajets / réservations).
  String statusLabel(String? status) {
    switch (status) {
      case 'draft':
        return tr('Brouillon', 'Draft');
      case 'published':
        return tr('Publié', 'Published');
      case 'pending':
        return tr('En attente', 'Pending');
      case 'accepted':
        return tr('Acceptée', 'Accepted');
      case 'matched':
        return tr('Apparié', 'Matched');
      case 'booked':
        return tr('Réservé', 'Booked');
      case 'picked_up':
        return tr('Récupéré', 'Picked up');
      case 'in_transit':
      case 'in_progress':
        return tr('En transit', 'In transit');
      case 'delivered':
      case 'completed':
        return tr('Livré', 'Delivered');
      case 'cancelled':
        return tr('Annulé', 'Cancelled');
      case 'disputed':
        return tr('Litige', 'Disputed');
      default:
        return status == null || status.isEmpty ? '—' : status;
    }
  }

  /// Statut de paiement d'une réservation (affichage seul, aucune action).
  String paymentStatusLabel(String? status) {
    switch (status) {
      case 'unpaid':
        return tr('Non payé', 'Unpaid');
      case 'pending':
        return tr('Paiement en cours', 'Payment pending');
      case 'paid':
        return tr('Payé', 'Paid');
      case 'released':
        return tr('Versé', 'Released');
      case 'refunded':
        return tr('Remboursé', 'Refunded');
      case 'failed':
        return tr('Échec du paiement', 'Payment failed');
      default:
        return status == null || status.isEmpty ? '—' : status;
    }
  }

  // Réservations.
  String get noBookingsTitle => tr('Aucune réservation', 'No bookings yet');
  String get noBookingsSubtitle => tr(
        'Vos réservations apparaîtront ici. Réservez un trajet depuis « Trouver des voyageurs ».',
        'Your bookings will appear here. Book a trip from “Find travelers”.',
      );
  String get bookingRef => tr('Référence', 'Reference');
  String get amount => tr('Montant', 'Amount');
  String get travelerPayout => tr('Versement voyageur', 'Traveler payout');
  String get paymentStatus => tr('Paiement', 'Payment');
  String get bookingSummary => tr('Résumé', 'Summary');
  String get parcelSection => tr('Colis', 'Parcel');
  String get tripSection => tr('Trajet', 'Trip');
  String get tracking => tr('Suivi', 'Tracking');
  String get pickupCode => tr('Code de remise', 'Pickup code');
  String get deliveryCode => tr('Code de livraison', 'Delivery code');
  String get openConversation =>
      tr('Ouvrir la conversation', 'Open conversation');

  // Réservation depuis la marketplace.
  String get book => tr('Réserver', 'Book');
  String get chooseParcel =>
      tr('Choisir un colis à envoyer', 'Choose a parcel to send');
  String get noPublishedParcels => tr(
        'Publiez d’abord un colis pour pouvoir réserver ce trajet.',
        'Publish a parcel first to book this trip.',
      );
  String get bookingCreated => tr('Réservation créée.', 'Booking created.');
  String get viewMyBookings =>
      tr('Voir mes réservations', 'View my bookings');
  String get bookingUnavailableForTraveler => tr(
        'La réservation est initiée par l’expéditeur du colis.',
        'Bookings are initiated by the parcel sender.',
      );

  // Messagerie.
  String get noConversationsTitle =>
      tr('Aucune conversation', 'No conversations');
  String get noConversationsSubtitle => tr(
        'Vos échanges liés aux réservations apparaîtront ici.',
        'Your booking-related chats will appear here.',
      );
  String get noMessagesYet => tr(
        'Aucun message. Écrivez le premier.',
        'No messages yet. Send the first one.',
      );
  String get messageHint => tr('Votre message…', 'Your message…');
  String get send => tr('Envoyer', 'Send');
  String get conversation => tr('Conversation', 'Conversation');

  // Divers.
  String get retry => tr('Réessayer', 'Retry');
  String get comingSoon =>
      tr('Écran en préparation.', 'Screen under construction.');
}
