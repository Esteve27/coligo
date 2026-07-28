part of 'home_screen.dart';

// Sections de l'accueil ColiTrip (PHASE 91-C). Widgets **de présentation
// uniquement** : aucune logique réseau ici (les données arrivent déjà résolues
// depuis `HomeScreen`). La priorité de l'activité vit dans `home_activity.dart`.

// ── En-tête ──────────────────────────────────────────────────────────────

/// En-tête sobre : salutation + sous-texte, cloche de notifications (badge) et
/// avatar (initiales) menant au compte. Aucun dégradé ni illustration.
class _HomeHeader extends ConsumerWidget {
  const _HomeHeader({required this.user});

  final dynamic user; // AuthUser?

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final firstName = (user?.firstName as String?)?.trim() ?? '';
    final greeting = firstName.isEmpty ? s.homeHello : s.homeHelloName(firstName);
    final unread = ref.watch(notificationsUnreadCountProvider).valueOrNull ?? 0;

    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                greeting,
                style: ColiTripTypography.screenTitle,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
              const SizedBox(height: ColiTripSpacing.s4),
              Text(
                s.homeGreetingSubtitle,
                style: ColiTripTypography.bodySmall,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
        const SizedBox(width: ColiTripSpacing.s12),
        _NotificationBell(unread: unread),
        const SizedBox(width: ColiTripSpacing.s8),
        _AccountAvatar(user: user),
      ],
    );
  }
}

/// Cloche de notifications + pastille non-lus (masquée si 0, « 99+ » au-delà).
class _NotificationBell extends StatelessWidget {
  const _NotificationBell({required this.unread});

  final int unread;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Stack(
      clipBehavior: Clip.none,
      children: [
        ColiTripIconButton(
          icon: LucideIcons.bell,
          semanticLabel: s.notifications,
          onPressed: () => context.push('/notifications'),
        ),
        if (unread > 0)
          Positioned(
            right: 4,
            top: 4,
            child: ColiTripUnreadDot(
              count: unread,
              semanticLabel: s.notifications,
            ),
          ),
      ],
    );
  }
}

/// Avatar discret (initiales) menant à l'onglet Compte du shell.
class _AccountAvatar extends ConsumerWidget {
  const _AccountAvatar({required this.user});

  final dynamic user; // AuthUser?

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final initials = _initials(
      (user?.firstName as String?) ?? '',
      (user?.lastName as String?) ?? '',
    );
    return Semantics(
      button: true,
      label: s.navAccount,
      child: SizedBox(
        width: ColiTripControlSizes.touchMin,
        height: ColiTripControlSizes.touchMin,
        child: Material(
          color: ColiTripColors.brandPrimarySoft,
          shape: const CircleBorder(),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => ref.read(shellTabProvider.notifier).state = 4,
            child: Center(
              child: initials.isEmpty
                  ? const Icon(LucideIcons.user,
                      size: 20, color: ColiTripColors.brandPrimary)
                  : Text(
                      initials,
                      style: ColiTripTypography.labelLarge.copyWith(
                        color: ColiTripColors.brandPrimary,
                      ),
                    ),
            ),
          ),
        ),
      ),
    );
  }

  static String _initials(String first, String last) {
    final f = first.trim();
    final l = last.trim();
    final a = f.isNotEmpty ? f[0] : '';
    final b = l.isNotEmpty ? l[0] : '';
    return (a + b).toUpperCase();
  }
}

// ── Activité en cours ────────────────────────────────────────────────────

/// Enveloppe d'apparition sobre (glissement + fondu), respecte « réduire les
/// animations ». Utilisée uniquement pour la carte d'activité.
class _Reveal extends StatelessWidget {
  const _Reveal({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (ColiTripMotion.reduced(context)) return child;
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: ColiTripMotion.standard,
      curve: ColiTripMotion.standardCurve,
      builder: (context, t, child) => Opacity(
        opacity: t,
        child: Transform.translate(
          offset: Offset(0, (1 - t) * ColiTripMotion.enterOffset),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

/// Squelette de la zone d'activité pendant le premier chargement.
class _ActivitySkeleton extends StatelessWidget {
  const _ActivitySkeleton();

  @override
  Widget build(BuildContext context) {
    return const ColiTripObjectCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ColiTripSkeleton(width: 140),
          SizedBox(height: ColiTripSpacing.s16),
          ColiTripSkeleton(height: 12),
          SizedBox(height: ColiTripSpacing.s8),
          ColiTripSkeleton(width: 180, height: 12),
          SizedBox(height: ColiTripSpacing.s20),
          ColiTripSkeleton(height: 44, radius: ColiTripRadius.pill),
        ],
      ),
    );
  }
}

/// Carte de l'activité prioritaire. Objet métier tangible → `ColiTripObjectCard`
/// + `ColiTripRouteLine`. Un **unique** CTA contextuel (bouton primaire : c'est
/// l'action la plus utile maintenant).
class _ActivityCard extends StatelessWidget {
  const _ActivityCard({required this.activity});

  final HomeActivity activity;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final spec = _ActivitySpec.of(context, s, activity);

    return ColiTripSection(
      title: s.homeActivityTitle,
      action: activity.activeBookingCount > 1
          ? ColiTripTertiaryButton(
              label: s.homeSeeAll,
              onPressed: () => context.push('/bookings'),
            )
          : null,
      child: ColiTripObjectCard(
        semanticLabel: '${spec.title} · ${spec.statusLabel}',
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(spec.title, style: ColiTripTypography.cardTitle),
                      const SizedBox(height: ColiTripSpacing.s4),
                      Text(spec.subtitle, style: ColiTripTypography.bodySmall),
                    ],
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                ColiTripStatusBadge(label: spec.statusLabel, tone: spec.tone),
              ],
            ),
            const SizedBox(height: ColiTripSpacing.s16),
            ColiTripRouteLine(points: spec.points),
            if (spec.amountValue != null) ...[
              const SizedBox(height: ColiTripSpacing.s16),
              Row(
                children: [
                  ColiTripAmount(
                    value: spec.amountValue!,
                    currency: spec.currency,
                  ),
                ],
              ),
            ],
            const SizedBox(height: ColiTripSpacing.s16),
            ColiTripPrimaryButton(
              label: spec.cta,
              icon: spec.ctaIcon,
              onPressed: () => context.push(spec.route),
            ),
          ],
        ),
      ),
    );
  }
}

/// Traduction d'une [HomeActivity] en éléments d'affichage (titre, statut,
/// tonalité, points de trajet, CTA). Regroupée ici pour garder la carte lisible.
class _ActivitySpec {
  const _ActivitySpec({
    required this.title,
    required this.subtitle,
    required this.statusLabel,
    required this.tone,
    required this.points,
    required this.cta,
    required this.ctaIcon,
    required this.route,
    this.amountValue,
    this.currency = 'USD',
  });

  final String title;
  final String subtitle;
  final String statusLabel;
  final ColiTripTone tone;
  final List<ColiTripRoutePoint> points;
  final String cta;
  final IconData ctaIcon;
  final String route;
  final String? amountValue;
  final String currency;

  static _ActivitySpec of(
      BuildContext context, AppStrings s, HomeActivity a) {
    switch (a.kind) {
      case HomeActivityKind.payment:
        final b = a.booking!;
        return _ActivitySpec(
          title: '${s.bookingRef} ${b.shortRef}',
          subtitle: s.homeActivityPaymentSub,
          statusLabel: s.paymentStatusLabel(b.paymentStatus),
          tone: ColiTripTone.warning,
          points: _bookingPoints(b, inTransit: false),
          cta: s.homePayNow,
          ctaIcon: LucideIcons.creditCard,
          route: '/bookings/${b.id}',
          amountValue: _amount(b.priceUsd),
          currency: b.currency ?? 'USD',
        );
      case HomeActivityKind.inTransit:
        final b = a.booking!;
        return _ActivitySpec(
          title: '${s.bookingRef} ${b.shortRef}',
          subtitle: s.homeActivityTransitSub,
          statusLabel: s.statusLabel(b.status),
          tone: ColiTripTone.progress,
          points: _bookingPoints(b, inTransit: true),
          cta: s.homeViewTracking,
          ctaIcon: LucideIcons.mapPin,
          route: '/bookings/${b.id}',
          amountValue: _amount(b.priceUsd),
          currency: b.currency ?? 'USD',
        );
      case HomeActivityKind.activeBooking:
        final b = a.booking!;
        return _ActivitySpec(
          title: '${s.bookingRef} ${b.shortRef}',
          subtitle: s.homeActivityBookingSub,
          statusLabel: s.statusLabel(b.status),
          tone: ColiTripTone.brand,
          points: _bookingPoints(b, inTransit: false),
          cta: s.homeViewBooking,
          ctaIcon: LucideIcons.arrowRight,
          route: '/bookings/${b.id}',
          amountValue: _amount(b.priceUsd),
          currency: b.currency ?? 'USD',
        );
      case HomeActivityKind.publishedParcel:
        final p = a.parcel!;
        return _ActivitySpec(
          title: p.title?.trim().isNotEmpty == true ? p.title! : s.parcelSection,
          subtitle: s.homeActivityParcelSub,
          statusLabel: s.statusLabel(p.status),
          tone: ColiTripTone.brand,
          points: _points(
            p.departureCity, p.departureCountry,
            p.arrivalCity, p.arrivalCountry,
            inTransit: false,
          ),
          cta: s.viewDetails,
          ctaIcon: LucideIcons.package,
          route: '/parcels/${p.id}',
        );
      case HomeActivityKind.upcomingTrip:
        final t = a.trip!;
        return _ActivitySpec(
          title: s.tripSection,
          subtitle: s.homeActivityTripSub,
          statusLabel: s.statusLabel(t.status ?? 'published'),
          tone: ColiTripTone.brand,
          points: _points(
            t.departureCity, t.departureCountry,
            t.arrivalCity, t.arrivalCountry,
            inTransit: false,
          ),
          cta: s.viewDetails,
          ctaIcon: LucideIcons.plane,
          route: '/trips/${t.id}',
        );
    }
  }

  static List<ColiTripRoutePoint> _bookingPoints(Booking b,
      {required bool inTransit}) {
    final p = b.parcel;
    final t = b.trip;
    return _points(
      p?.departureCity ?? t?.departureCity,
      p?.departureCountry ?? t?.departureCountry,
      p?.arrivalCity ?? t?.arrivalCity,
      p?.arrivalCountry ?? t?.arrivalCountry,
      inTransit: inTransit,
    );
  }

  /// Deux points de trajet ; en transit → départ « fait » (cyan) et arrivée
  /// « active » (bleu) pour matérialiser le mouvement, sinon départ « actif ».
  static List<ColiTripRoutePoint> _points(
    String? fromCity,
    String? fromCountry,
    String? toCity,
    String? toCountry, {
    required bool inTransit,
  }) {
    return [
      ColiTripRoutePoint(
        label: fromCity ?? fromCountry ?? '—',
        sublabel: fromCity != null ? fromCountry : null,
        state: inTransit ? ColiTripNodeState.done : ColiTripNodeState.active,
      ),
      ColiTripRoutePoint(
        label: toCity ?? toCountry ?? '—',
        sublabel: toCity != null ? toCountry : null,
        state: inTransit ? ColiTripNodeState.active : ColiTripNodeState.future,
      ),
    ];
  }

  static String? _amount(double? v) {
    if (v == null) return null;
    return v == v.roundToDouble()
        ? v.toStringAsFixed(0)
        : v.toStringAsFixed(2);
  }
}

// ── Action principale (« Publier ») ──────────────────────────────────────

/// Section d'action dominante. [dominant] pilote la hiérarchie : bouton
/// **primaire** quand aucune activité ne porte déjà le CTA principal, sinon
/// **secondaire** (jamais deux boutons primaires concurrents à l'écran).
class _PrimaryActionSection extends StatelessWidget {
  const _PrimaryActionSection({required this.dominant, required this.onPublish});

  final bool dominant;
  final VoidCallback onPublish;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return dominant
        ? ColiTripPrimaryButton(
            label: s.homePublish,
            icon: LucideIcons.plus,
            onPressed: onPublish,
          )
        : ColiTripSecondaryButton(
            label: s.homePublish,
            icon: LucideIcons.plus,
            onPressed: onPublish,
          );
  }
}

/// Ouvre le choix de publication (compte unique : deux usages, pas deux rôles).
/// Aucune logique métier — navigue vers les routes de création existantes.
Future<void> showPublishSheet(BuildContext context, AppStrings s) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          ColiTripSpacing.s20,
          ColiTripSpacing.s20,
          ColiTripSpacing.s20,
          ColiTripSpacing.s24,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: ColiTripColors.borderStrong,
                  borderRadius: BorderRadius.circular(ColiTripRadius.pill),
                ),
              ),
            ),
            const SizedBox(height: ColiTripSpacing.s20),
            Text(s.homePublishSheetTitle,
                style: ColiTripTypography.sectionTitle),
            const SizedBox(height: ColiTripSpacing.s4),
            Text(s.homePublishSheetSubtitle,
                style: ColiTripTypography.bodySmall),
            const SizedBox(height: ColiTripSpacing.s16),
            _PublishOption(
              icon: LucideIcons.package,
              title: s.sendParcel,
              description: s.sendParcelDesc,
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.push('/parcels/new');
              },
            ),
            const SizedBox(height: ColiTripSpacing.s12),
            _PublishOption(
              icon: LucideIcons.plane,
              title: s.publishTrip,
              description: s.publishTripDesc,
              onTap: () {
                Navigator.of(sheetContext).pop();
                context.push('/trips/new');
              },
            ),
          ],
        ),
      ),
    ),
  );
}

/// Une option du bottom sheet « Publier » : icône tintée + titre + description.
class _PublishOption extends StatelessWidget {
  const _PublishOption({
    required this.icon,
    required this.title,
    required this.description,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String description;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: title,
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onTap,
          borderRadius: ColiTripRadius.cardAll,
          child: Container(
            constraints: const BoxConstraints(
              minHeight: ColiTripControlSizes.listItemMinHeight,
            ),
            padding: const EdgeInsets.all(ColiTripSpacing.s16),
            decoration: const BoxDecoration(
              color: ColiTripColors.surfaceSecondary,
              borderRadius: ColiTripRadius.cardAll,
            ),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: const BoxDecoration(
                    color: ColiTripColors.brandPrimarySoft,
                    shape: BoxShape.circle,
                  ),
                  child: Icon(icon,
                      size: ColiTripIconSizes.action,
                      color: ColiTripColors.brandPrimary),
                ),
                const SizedBox(width: ColiTripSpacing.s12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(title, style: ColiTripTypography.cardTitle),
                      const SizedBox(height: 2),
                      Text(description, style: ColiTripTypography.bodySmall),
                    ],
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                const Icon(LucideIcons.chevronRight,
                    size: ColiTripIconSizes.inline,
                    color: ColiTripColors.inkTertiary),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ── Accès secondaires ────────────────────────────────────────────────────

/// Accès rapides (≤ 4) : réservations, messages (badge), portefeuille, support.
/// Lignes légères, surface neutre, cible tactile pleine largeur ≥ 48 dp.
class _SecondaryActions extends ConsumerWidget {
  const _SecondaryActions();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final s = AppStrings.of(context);
    final unreadMessages = ref.watch(messagesUnreadCountProvider);

    return ColiTripSection(
      title: s.homeQuickAccessTitle,
      child: Column(
        children: [
          _QuickRow(
            icon: LucideIcons.calendarCheck,
            label: s.bookings,
            onTap: () => context.push('/bookings'),
          ),
          _QuickRow(
            icon: LucideIcons.messageSquare,
            label: s.navMessages,
            badge: unreadMessages,
            onTap: () => ref.read(shellTabProvider.notifier).state = 3,
          ),
          _QuickRow(
            icon: LucideIcons.wallet,
            label: s.wallet,
            onTap: () => context.push('/wallet'),
          ),
          _QuickRow(
            icon: LucideIcons.headset,
            label: s.support,
            onTap: () => context.push('/support'),
          ),
        ],
      ),
    );
  }
}

/// Ligne d'accès rapide : icône tintée, libellé, badge optionnel, chevron.
class _QuickRow extends StatelessWidget {
  const _QuickRow({
    required this.icon,
    required this.label,
    required this.onTap,
    this.badge = 0,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final int badge;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: label,
      child: Material(
        type: MaterialType.transparency,
        child: InkWell(
          onTap: onTap,
          borderRadius: ColiTripRadius.mdAll,
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              minHeight: ColiTripControlSizes.touchMin,
            ),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                vertical: ColiTripSpacing.s8,
              ),
              child: Row(
                children: [
                  Container(
                    width: 40,
                    height: 40,
                    decoration: const BoxDecoration(
                      color: ColiTripColors.surfaceSecondary,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(icon,
                        size: ColiTripIconSizes.inline,
                        color: ColiTripColors.inkSecondary),
                  ),
                  const SizedBox(width: ColiTripSpacing.s12),
                  Expanded(
                    child: Text(label, style: ColiTripTypography.labelLarge),
                  ),
                  if (badge > 0) ...[
                    ColiTripUnreadDot(count: badge),
                    const SizedBox(width: ColiTripSpacing.s8),
                  ],
                  const Icon(LucideIcons.chevronRight,
                      size: ColiTripIconSizes.inline,
                      color: ColiTripColors.inkTertiary),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ── Découverte (aperçu marketplace léger) ────────────────────────────────

/// Découverte : **deux entrées éditoriales** vers les écrans marketplace.
///
/// Choix assumé (voir doc `HomeScreen`) : ne PAS charger de listes dynamiques
/// ici — cela ajouterait deux appels réseau (`marketplaceTrips/Parcels`) et un
/// mur de cartes. Deux entrées suffisent à ouvrir la découverte sans coût.
class _DiscoverSection extends StatelessWidget {
  const _DiscoverSection();

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColiTripSection(
      title: s.homeDiscoverTitle,
      child: Column(
        children: [
          _QuickRow(
            icon: LucideIcons.navigation,
            label: s.findTravelers,
            onTap: () => context.push('/travelers'),
          ),
          _QuickRow(
            icon: LucideIcons.package,
            label: s.findSenders,
            onTap: () => context.push('/senders'),
          ),
        ],
      ),
    );
  }
}

// ── État de démarrage ────────────────────────────────────────────────────

/// Starter state premium (aucun colis / trajet / réservation). Message de
/// valeur + action « Publier » dominante ; la ligne de trajet sert d'élément
/// graphique minimal (aucune illustration lourde ni CustomPainter).
class _StarterState extends StatelessWidget {
  const _StarterState({required this.onPublish});

  final VoidCallback onPublish;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return ColiTripObjectCard(
      padding: const EdgeInsets.all(ColiTripSpacing.s24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const ColiTripRouteLine(
            points: [
              ColiTripRoutePoint(
                  label: 'A', state: ColiTripNodeState.active),
              ColiTripRoutePoint(
                  label: 'B', state: ColiTripNodeState.future),
            ],
          ),
          const SizedBox(height: ColiTripSpacing.s20),
          Text(s.homeStarterTitle, style: ColiTripTypography.sectionTitle),
          const SizedBox(height: ColiTripSpacing.s8),
          Text(s.homeStarterMessage, style: ColiTripTypography.bodyMedium),
          const SizedBox(height: ColiTripSpacing.s20),
          ColiTripPrimaryButton(
            label: s.homePublish,
            icon: LucideIcons.plus,
            onPressed: onPublish,
          ),
        ],
      ),
    );
  }
}

// ── KYC (confiance) ──────────────────────────────────────────────────────

/// Rappel KYC **léger et conditionnel** (jamais permanent). Une seule action.
/// N'expose jamais d'erreur backend brute — uniquement des statuts connus.
class _HomeKycPrompt extends StatelessWidget {
  const _HomeKycPrompt({required this.status});

  final String? status;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    switch (status) {
      case 'pending':
      case 'under_review':
        return ColiTripBanner.info(
          s.homeKycPendingMessage,
          title: s.homeKycPendingTitle,
        );
      case 'rejected':
        return ColiTripBanner.warning(
          s.homeKycRejectedMessage,
          title: s.homeKycRejectedTitle,
        )._withAction(s.homeVerifyCta, () => context.push('/kyc'));
      default:
        return ColiTripBanner.info(
          s.homeKycVerifyMessage,
          title: s.homeKycVerifyTitle,
        )._withAction(s.homeVerifyCta, () => context.push('/kyc'));
    }
  }
}

/// Rattache une action à une bannière factory (les factories n'exposent pas
/// `onAction`). Reconstruit la bannière avec la même tonalité/icône.
extension _BannerAction on ColiTripBanner {
  ColiTripBanner _withAction(String label, VoidCallback onAction) =>
      ColiTripBanner(
        message: message,
        title: title,
        tone: tone,
        icon: icon,
        actionLabel: label,
        onAction: onAction,
      );
}
