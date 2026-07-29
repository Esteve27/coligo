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
  String get loginTitle => tr('Votre compte ColiTrip', 'Your ColiTrip account');
  String get loggingIn => tr('Connexion...', 'Logging in...');
  String get createAccount =>
      tr('Créer un compte ColiTrip', 'Create a ColiTrip account');
  String get registerTitle => tr('Un seul compte ColiTrip', 'A single ColiTrip account');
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
  String get coligoMember => tr('Membre ColiTrip', 'ColiTrip member');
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
        'Laissez vide pour le tarif ColiTrip par défaut.',
        'Leave empty for the default ColiTrip rate.',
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
      case 'requires_action':
        return tr('Action requise', 'Action required');
      case 'cancelled':
        return tr('Annulé', 'Cancelled');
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

  // Actions de suivi / livraison (voyageur = confirme avec le code OTP).
  String get confirmPickupCta =>
      tr('Confirmer la prise en charge', 'Confirm pickup');
  String get confirmDeliveryCta =>
      tr('Confirmer la livraison', 'Confirm delivery');
  String get markInTransitCta => tr('Déclarer en transit', 'Mark in transit');
  String get markInTransitConfirm => tr(
        'Confirmez-vous que le colis est en route vers sa destination ?',
        'Do you confirm the parcel is on its way to its destination?',
      );
  String get inTransitConfirmed =>
      tr('Colis marqué en transit.', 'Parcel marked in transit.');
  String get enterPickupCode => tr(
        'Saisissez le code de remise communiqué par l’expéditeur.',
        'Enter the pickup code provided by the sender.',
      );
  String get enterDeliveryCode => tr(
        'Saisissez le code de livraison communiqué par l’expéditeur.',
        'Enter the delivery code provided by the sender.',
      );
  String get otpCodeLabel => tr('Code à 6 chiffres', '6-digit code');
  String get otpInvalidFormat => tr(
        'Le code doit contenir 6 chiffres.',
        'The code must be 6 digits.',
      );
  String get confirm => tr('Confirmer', 'Confirm');
  String get pickupConfirmed =>
      tr('Prise en charge confirmée.', 'Pickup confirmed.');
  String get deliveryConfirmed =>
      tr('Livraison confirmée.', 'Delivery confirmed.');
  String get senderCodesTitle =>
      tr('Vos codes de suivi', 'Your tracking codes');
  String get senderCodesHint => tr(
        'Communiquez chaque code au voyageur uniquement au bon moment : '
            'le code de remise à la prise en charge, le code de livraison à la remise.',
        'Share each code with the traveler only at the right moment: '
            'the pickup code at handover, the delivery code on final drop-off.',
      );
  String get cancelBookingCta => tr('Annuler la réservation', 'Cancel booking');
  String get cancelWithRefundCta =>
      tr('Annuler et se faire rembourser', 'Cancel and get refunded');
  String get cancelBookingConfirm => tr(
        'Voulez-vous vraiment annuler cette réservation ? Cette action est définitive.',
        'Do you really want to cancel this booking? This action is final.',
      );
  String get cancelWithRefundConfirm => tr(
        'Annuler cette réservation payée et demander le remboursement ?',
        'Cancel this paid booking and request a refund?',
      );
  String get bookingCancelled =>
      tr('Réservation annulée.', 'Booking cancelled.');
  String get refundRequested =>
      tr('Annulation et remboursement enregistrés.', 'Cancellation and refund recorded.');
  String get back => tr('Retour', 'Back');
  String get actionFailed =>
      tr('L’action a échoué. Réessayez.', 'The action failed. Try again.');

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

  // Portefeuille (lecture seule).
  String get walletAvailable => tr('Disponible à recevoir', 'Available to receive');
  String get walletPending => tr('Sous séquestre', 'In escrow');
  String get walletProcessing => tr('Versement en traitement', 'Payout processing');
  String get walletPaidOut => tr('Déjà versé', 'Already paid out');
  String get walletGross => tr('Total encaissé', 'Total collected');
  String get walletTransactions => tr('Transactions', 'Transactions');
  String get walletNoTransactions => tr(
        'Aucune transaction pour le moment. Votre solde s’affichera après vos livraisons.',
        'No transactions yet. Your balance will appear after your deliveries.',
      );
  String get walletReadOnlyNote => tr(
        'Affichage seul. Les versements sont traités par ColiTrip ; aucun retrait depuis l’app.',
        'Display only. Payouts are handled by ColiTrip; no withdrawal from the app.',
      );

  // Notifications.
  String get noNotificationsTitle =>
      tr('Aucune notification', 'No notifications');
  String get noNotificationsSubtitle => tr(
        'Vous serez prévenu ici des mises à jour de vos réservations.',
        'You will be notified here about your booking updates.',
      );
  String get markAllRead => tr('Tout marquer comme lu', 'Mark all as read');
  String get markReadError => tr(
        'Impossible de marquer comme lu. Réessayez.',
        'Could not mark as read. Try again.',
      );
  String get markAllReadError => tr(
        'Impossible de tout marquer comme lu. Réessayez.',
        'Could not mark all as read. Try again.',
      );

  // KYC.
  String kycStatusLabel(String? status, {bool verifiedProfile = false}) {
    if (verifiedProfile || status == 'approved') {
      return tr('Identité vérifiée', 'Identity verified');
    }
    switch (status) {
      case 'pending':
        return tr('En attente de vérification', 'Pending verification');
      case 'under_review':
        return tr('En cours d’examen', 'Under review');
      case 'rejected':
        return tr('Vérification refusée', 'Verification rejected');
      default:
        return tr('Identité non vérifiée', 'Identity not verified');
    }
  }

  String kycExplanation(String? status, {bool verifiedProfile = false}) {
    if (verifiedProfile || status == 'approved') {
      return tr(
        'Votre identité est vérifiée. Vous pouvez publier des trajets et transporter des colis.',
        'Your identity is verified. You can publish trips and carry parcels.',
      );
    }
    switch (status) {
      case 'pending':
      case 'under_review':
        return tr(
          'Votre dossier est en cours de vérification. Vous serez notifié après examen.',
          'Your submission is being reviewed. You will be notified once done.',
        );
      case 'rejected':
        return tr(
          'Votre vérification a été refusée. Vous pouvez soumettre à nouveau depuis le web.',
          'Your verification was rejected. You can submit again from the web.',
        );
      default:
        return tr(
          'Vérifiez votre identité pour publier des trajets et transporter des colis.',
          'Verify your identity to publish trips and carry parcels.',
        );
    }
  }

  String get kycRejectionReason => tr('Motif du refus', 'Rejection reason');
  String get kycSubmitOnWeb => tr(
        'La soumission de pièce d’identité se fait pour l’instant sur le site web ColiTrip. Elle arrivera sur mobile prochainement.',
        'Identity document submission is currently done on the ColiTrip website. It will come to mobile soon.',
      );
  String get kycSubmittedOn => tr('Soumis le', 'Submitted on');
  String get kycReviewedOn => tr('Examiné le', 'Reviewed on');

  // Support.
  String get newTicket => tr('Nouveau ticket', 'New ticket');
  String get subject => tr('Sujet', 'Subject');
  String get supportMessage => tr('Message', 'Message');
  String get priority => tr('Priorité', 'Priority');
  String get sendTicket => tr('Envoyer', 'Send');
  String get ticketCreated =>
      tr('Ticket envoyé. Nous revenons vers vous.', 'Ticket sent. We’ll get back to you.');
  String get noTicketsTitle => tr('Aucun ticket', 'No tickets');
  String get noTicketsSubtitle => tr(
        'Besoin d’aide ? Créez un ticket de support.',
        'Need help? Create a support ticket.',
      );

  // Détail ticket + fil de discussion.
  String get ticketDetail => tr('Détail du ticket', 'Ticket detail');
  String get supportAgentLabel => tr('Support ColiTrip', 'ColiTrip Support');
  String get youLabel => tr('Vous', 'You');
  String get yourReply => tr('Votre réponse', 'Your reply');
  String get replyHint =>
      tr('Écrivez votre réponse…', 'Write your reply…');
  String get sendReply => tr('Envoyer', 'Send');
  String get replySent => tr('Réponse envoyée.', 'Reply sent.');
  String get replyEmpty =>
      tr('Écrivez un message avant d’envoyer.', 'Write a message before sending.');
  String get ticketClosedNotice => tr(
        'Ce ticket est fermé. Créez un nouveau ticket si le problème continue.',
        'This ticket is closed. Create a new ticket if the problem continues.',
      );
  String get ticketLoadError =>
      tr('Impossible de charger le ticket.', 'Could not load the ticket.');
  String get replyError => tr(
        'Impossible d’envoyer la réponse. Réessayez.',
        'Could not send the reply. Try again.',
      );

  String supportCategoryLabel(String key) {
    switch (key) {
      case 'booking':
        return tr('Réservation', 'Booking');
      case 'payment':
        return tr('Paiement', 'Payment');
      case 'dispute':
        return tr('Litige', 'Dispute');
      case 'parcel':
        return tr('Colis', 'Parcel');
      case 'trip':
        return tr('Trajet', 'Trip');
      case 'account':
        return tr('Compte', 'Account');
      case 'technical':
        return tr('Technique', 'Technical');
      default:
        return tr('Autre', 'Other');
    }
  }

  String supportPriorityLabel(String key) {
    switch (key) {
      case 'low':
        return tr('Basse', 'Low');
      case 'high':
        return tr('Haute', 'High');
      case 'urgent':
        return tr('Urgente', 'Urgent');
      default:
        return tr('Normale', 'Normal');
    }
  }

  String supportStatusLabel(String? status) {
    switch (status) {
      case 'open':
        return tr('Ouvert', 'Open');
      case 'in_progress':
        return tr('En cours', 'In progress');
      case 'resolved':
        return tr('Résolu', 'Resolved');
      case 'closed':
        return tr('Fermé', 'Closed');
      default:
        return status == null || status.isEmpty ? '—' : status;
    }
  }

  // Cadre légal.
  String get legalMvpDisclaimer => tr(
        'Contenu indicatif (MVP). À valider juridiquement avant le lancement officiel.',
        'Indicative content (MVP). To be legally reviewed before official launch.',
      );

  // Accueil (PHASE 91-C) — centre de contrôle personnel, compte unique.
  String get homeHello => tr('Bonjour', 'Hello');
  String homeHelloName(String name) => tr('Bonjour $name', 'Hello $name');
  String get homeGreetingSubtitle =>
      tr('Que voulez-vous faire aujourd’hui ?', 'What would you like to do today?');
  String get homeActivityTitle => tr('Votre activité', 'Your activity');
  String get homeSeeAllBookings =>
      tr('Voir toutes mes réservations', 'See all my bookings');
  String get homeSeeAll => tr('Tout voir', 'See all');
  String get homeActivityError =>
      tr('Activité indisponible pour le moment.', 'Activity unavailable right now.');

  // Action principale (bottom sheet « Publier »).
  String get homePublish => tr('Publier', 'Publish');
  String get homePublishSheetTitle =>
      tr('Que voulez-vous publier ?', 'What would you like to publish?');
  String get homePublishSheetSubtitle => tr(
        'Un seul compte pour envoyer et pour transporter.',
        'One account to send and to carry.',
      );
  String get sendParcelDesc =>
      tr('Trouvez un voyageur pour l’acheminer.', 'Find a traveler to carry it.');
  String get publishTripDesc =>
      tr('Rentabilisez vos kilos disponibles.', 'Make your spare kilos count.');

  // Activité en cours — sous-titres & CTA.
  String get homePayNow => tr('Payer', 'Pay');
  String get homeViewTracking => tr('Voir le suivi', 'View tracking');
  String get homeViewBooking => tr('Voir la réservation', 'View booking');
  String get homeActivityPaymentSub =>
      tr('Un paiement est en attente.', 'A payment is pending.');
  String get homeActivityTransitSub =>
      tr('Votre colis est en route.', 'Your parcel is on its way.');
  String get homeActivityBookingSub =>
      tr('Réservation en cours.', 'Booking in progress.');
  String get homeActivityParcelSub =>
      tr('Votre colis est publié.', 'Your parcel is published.');
  String get homeActivityTripSub => tr('Trajet à venir.', 'Upcoming trip.');

  // Accès secondaires & découverte.
  String get homeQuickAccessTitle => tr('Accès rapides', 'Quick access');
  String get homeDiscoverTitle => tr('Découvrir', 'Discover');
  String get homeFindTravelersDesc =>
      tr('Des trajets pour vos colis.', 'Trips for your parcels.');
  String get homeFindSendersDesc =>
      tr('Des colis à transporter.', 'Parcels to carry.');

  // État de démarrage (aucun colis / trajet / réservation).
  String get homeStarterTitle =>
      tr('Envoyez et transportez en confiance', 'Send and carry with confidence');
  String get homeStarterMessage => tr(
        'Publiez un colis à expédier ou un trajet que vous allez faire. ColiTrip s’occupe du paiement sécurisé et du suivi.',
        'Publish a parcel to send or a trip you are taking. ColiTrip handles secure payment and tracking.',
      );

  // Rappel KYC (affiché uniquement si une action est requise).
  String get homeKycVerifyTitle =>
      tr('Vérifiez votre identité', 'Verify your identity');
  String get homeKycVerifyMessage => tr(
        'Nécessaire pour publier un trajet et transporter des colis.',
        'Required to publish a trip and carry parcels.',
      );
  String get homeKycPendingTitle =>
      tr('Vérification en cours', 'Verification in progress');
  String get homeKycPendingMessage => tr(
        'Nous examinons votre dossier. Vous serez notifié.',
        'We are reviewing your submission. You will be notified.',
      );
  String get homeKycRejectedTitle =>
      tr('Document à soumettre de nouveau', 'Document to resubmit');
  String get homeKycRejectedMessage => tr(
        'Votre vérification n’a pas abouti. Reprenez la démarche.',
        'Your verification did not pass. Please start again.',
      );
  String get homeVerifyCta => tr('Vérifier', 'Verify');

  // Parcours colis — liste & filtres (PHASE 91-D).
  String get parcelsSubtitle => tr(
        'Vos colis publiés et leur statut.',
        'Your published parcels and their status.',
      );
  String get parcelFilterAll => tr('Tous', 'All');
  String get parcelFilterActive => tr('Actifs', 'Active');
  String get parcelFilterDone => tr('Terminés', 'Completed');
  String get parcelFilterEmpty =>
      tr('Aucun colis dans ce filtre.', 'No parcels in this filter.');
  String get publishParcelCta => tr('Publier un colis', 'Publish a parcel');
  String get publishFirstParcel =>
      tr('Publier mon premier colis', 'Publish my first parcel');
  String get parcelCharacteristics =>
      tr('Caractéristiques', 'Characteristics');
  String get parcelCreatedOn => tr('Créé le', 'Created on');

  /// Libellé localisé d'une catégorie de colis (clé backend `category`).
  String parcelCategoryLabel(String? key) {
    switch (key) {
      case 'documents':
        return tr('Documents', 'Documents');
      case 'clothes':
        return tr('Vêtements', 'Clothes');
      case 'electronics':
        return tr('Électronique', 'Electronics');
      case 'food':
        return tr('Alimentaire', 'Food');
      case 'gift':
        return tr('Cadeau', 'Gift');
      case 'other':
        return tr('Autre', 'Other');
      default:
        return (key == null || key.isEmpty) ? '—' : key;
    }
  }

  // Création multi-étapes.
  String get parcelStepRouteTitle => tr('Trajet', 'Route');
  String get parcelStepRouteSubtitle => tr(
        'D’où part le colis, et où va-t-il ?',
        'Where does the parcel start and end?',
      );
  String get parcelStepParcelTitle => tr('Colis', 'Parcel');
  String get parcelStepParcelSubtitle =>
      tr('Décrivez ce que vous envoyez.', 'Describe what you are sending.');
  String get parcelStepRecipientTitle => tr('Destinataire', 'Recipient');
  String get parcelStepRecipientSubtitle => tr(
        'Qui réceptionne le colis à l’arrivée ?',
        'Who receives the parcel on arrival?',
      );
  String get parcelStepSummaryTitle => tr('Récapitulatif', 'Summary');
  String get parcelStepSummarySubtitle =>
      tr('Vérifiez avant de publier.', 'Check before publishing.');

  /// « Étape 2 / 4 ».
  String parcelStepProgress(int current, int total) =>
      tr('Étape $current / $total', 'Step $current / $total');
  String get continueCta => tr('Continuer', 'Continue');
  String get publishParcelFinal => tr('Publier le colis', 'Publish the parcel');
  String get recipientPrivacyNote => tr(
        'Ces informations servent à la remise. Elles ne sont jamais visibles par les voyageurs.',
        'These details are used for delivery. They are never visible to travelers.',
      );
  String get recipientHiddenFromTravelers =>
      tr('Non visible par les voyageurs', 'Not visible to travelers');
  String get parcelSummaryVisibilityNote => tr(
        'Les voyageurs verront le trajet, la catégorie, le poids et la description — jamais le destinataire.',
        'Travelers will see the route, category, weight and description — never the recipient.',
      );
  String get editSection => tr('Modifier', 'Edit');

  // Abandon du formulaire.
  String get abandonTitle =>
      tr('Abandonner la saisie ?', 'Discard this parcel?');
  String get abandonMessage => tr(
        'Les informations saisies seront perdues.',
        'The information you entered will be lost.',
      );
  String get abandonConfirm => tr('Abandonner', 'Discard');
  String get abandonCancel => tr('Continuer la saisie', 'Keep editing');

  // Détail colis.
  String get parcelPublishedNote => tr(
        'Ce colis est visible par les voyageurs sur des trajets compatibles. Vous serez notifié dès qu’un voyageur le réserve.',
        'This parcel is visible to travelers on matching trips. You will be notified as soon as a traveler books it.',
      );
  String get parcelEngagedNote => tr(
        'Ce colis est engagé dans une réservation : il ne peut plus être modifié. Suivez son avancement depuis vos réservations.',
        'This parcel is part of a booking: it can no longer be edited. Track its progress from your bookings.',
      );
  String get parcelRecipientDetailNote => tr(
        'Le destinataire et son contact, saisis à la création, sont gérés côté sécurité et ne sont pas affichés ici.',
        'The recipient and their contact, set at creation, are handled by security and not shown here.',
      );

  // Parcours voyageur — trajets (PHASE 91-E).
  String get tripsSubtitle => tr(
        'Vos trajets publiés et l’espace disponible.',
        'Your published trips and available space.',
      );
  String get tripFilterAll => tr('Tous', 'All');
  String get tripFilterUpcoming => tr('À venir', 'Upcoming');
  String get tripFilterDone => tr('Terminés', 'Completed');
  String get tripFilterEmpty =>
      tr('Aucun trajet dans ce filtre.', 'No trips in this filter.');
  String get publishTripCta => tr('Publier un trajet', 'Publish a trip');
  String get publishFirstTrip =>
      tr('Publier mon premier trajet', 'Publish my first trip');

  // Capacité (présentation ; seul `availableWeightKg` existe côté modèle).
  String get tripCapacitySection => tr('Capacité', 'Capacity');
  String tripCapacityAvailable(String weight) =>
      tr('$weight disponibles', '$weight available');
  String get tripCapacityFull => tr('Complet', 'Full');
  String get tripCapacityLow => tr('Capacité faible', 'Low capacity');
  String get tripDatesSection => tr('Dates', 'Dates');
  String get tripPriceDefault =>
      tr('Tarif ColiTrip par défaut', 'Default ColiTrip rate');
  String get pricePerKgSuffix => tr('/kg', '/kg');

  // Création multi-étapes (trajet).
  String get tripStepRouteTitle => tr('Itinéraire', 'Route');
  String get tripStepRouteSubtitle => tr(
        'D’où partez-vous, et où allez-vous ?',
        'Where do you start, and where do you go?',
      );
  String get tripStepDatesTitle => tr('Dates', 'Dates');
  String get tripStepDatesSubtitle =>
      tr('Quand voyagez-vous ?', 'When are you traveling?');
  String get tripStepCapacityTitle => tr('Capacité & tarif', 'Capacity & price');
  String get tripStepCapacitySubtitle => tr(
        'Combien de kilos proposez-vous ?',
        'How many kilos do you offer?',
      );
  String get tripStepSummaryTitle => tr('Récapitulatif', 'Summary');
  String get tripStepSummarySubtitle =>
      tr('Vérifiez avant de publier.', 'Check before publishing.');
  String get publishTripFinal => tr('Publier le trajet', 'Publish the trip');
  String get tripSummaryVisibilityNote => tr(
        'Les expéditeurs verront le trajet, les dates, la capacité et le tarif.',
        'Senders will see the route, dates, capacity and price.',
      );
  String get tripEngagedNote => tr(
        'Ce trajet est engagé dans une ou plusieurs réservations : il ne peut plus être modifié. Suivez-le depuis vos réservations.',
        'This trip is part of one or more bookings: it can no longer be edited. Track it from your bookings.',
      );

  // KYC (publication de trajet — le backend exige une identité vérifiée).
  String get tripKycRequiredTitle =>
      tr('Vérifiez votre identité', 'Verify your identity');
  String get tripKycRequiredMessage => tr(
        'La publication d’un trajet nécessite une identité vérifiée.',
        'Publishing a trip requires a verified identity.',
      );
  String get tripKycPendingTitle =>
      tr('Vérification en cours', 'Verification in progress');
  String get tripKycPendingMessage => tr(
        'Votre identité est en cours de vérification. Vous pourrez publier une fois validée.',
        'Your identity is being verified. You will be able to publish once approved.',
      );
  String get tripKycRejectedTitle =>
      tr('Vérification à reprendre', 'Verification to redo');
  String get tripKycRejectedMessage => tr(
        'Votre vérification n’a pas abouti. Reprenez la démarche pour publier un trajet.',
        'Your verification did not pass. Redo it to publish a trip.',
      );

  // Marketplace colis (côté voyageur).
  String get sendersSubtitle =>
      tr('Colis compatibles avec vos trajets.', 'Parcels matching your trips.');
  String get filterByCountry => tr('Filtrer par pays', 'Filter by country');
  String get filterFrom => tr('Départ', 'From');
  String get filterTo => tr('Arrivée', 'To');
  String get filterAll => tr('Tous', 'All');

  // Parcours réservations (PHASE 91-F).
  String get bookingsSubtitle => tr(
        'Suivez l’avancement de vos échanges.',
        'Track the progress of your exchanges.',
      );
  String get bookingFilterAll => tr('Toutes', 'All');
  String get bookingFilterTodo => tr('À traiter', 'To do');
  String get bookingFilterOngoing => tr('En cours', 'Ongoing');
  String get bookingFilterDone => tr('Terminées', 'Completed');
  String get bookingFilterEmpty =>
      tr('Aucune réservation dans ce filtre.', 'No bookings in this filter.');

  // Indices d'action (carte & liste).
  String get bookingHintToDo => tr('À traiter', 'Action needed');

  // Timeline — jalons du parcours nominal.
  String get bookingTlCreated => tr('Réservation créée', 'Booking created');
  String get bookingTlPaid => tr('Paiement confirmé', 'Payment confirmed');
  String get bookingTlPickedUp => tr('Colis remis', 'Parcel handed over');
  String get bookingTlInTransit => tr('En transit', 'In transit');
  String get bookingTlDelivered => tr('Livré', 'Delivered');
  String get bookingTrackingBlockedCancelled => tr(
        'Cette réservation a été annulée. Aucune autre étape n’est prévue.',
        'This booking was cancelled. No further steps are expected.',
      );
  String get bookingTrackingBlockedDisputed => tr(
        'Cette réservation fait l’objet d’un litige traité en dehors de l’application.',
        'This booking is under a dispute handled outside the app.',
      );

  // Bloc paiement.
  String get bookingPaymentSection => tr('Paiement', 'Payment');
  String get bookingPaymentSecurityNote => tr(
        'Paiement sécurisé par Stripe. Le montant est conservé jusqu’à la livraison confirmée.',
        'Secure payment by Stripe. The amount is held until delivery is confirmed.',
      );
  String get bookingPaymentConfirming =>
      tr('Paiement en cours de confirmation…', 'Payment is being confirmed…');
  String get bookingPaymentDone => tr('Paiement confirmé', 'Payment confirmed');
  String get bookingPaymentTotal => tr('Montant total', 'Total amount');

  // Participants & support.
  String get bookingParticipants => tr('Participants', 'Participants');
  String get bookingRoleSender => tr('Expéditeur', 'Sender');
  String get bookingRoleTraveler => tr('Voyageur', 'Traveler');
  String get bookingRoleYou => tr('Vous', 'You');
  String get bookingSendMessage => tr('Envoyer un message', 'Send a message');
  String get bookingContactSupport => tr('Contacter le support', 'Contact support');
  String get bookingViewParcel => tr('Voir le colis', 'View parcel');
  String get bookingViewTrip => tr('Voir le trajet', 'View trip');

  // Codes.
  String get bookingCodeCopy => tr('Copier', 'Copy');
  String get bookingCodeCopied => tr('Code copié', 'Code copied');

  // Prochaine étape.
  String get bookingNextStep => tr('Prochaine étape', 'Next step');

  // Divers.
  String get retry => tr('Réessayer', 'Retry');
}
