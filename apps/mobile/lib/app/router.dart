import 'package:flutter/foundation.dart' show kDebugMode;
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/account/edit_account_screen.dart';
import '../features/auth/login_screen.dart';
import '../features/auth/register_screen.dart';
import '../features/auth/session_controller.dart';
import '../features/bookings/booking_detail_screen.dart';
import '../features/bookings/bookings_screen.dart';
import '../features/kyc/kyc_screen.dart';
import '../features/legal/legal_screen.dart';
import '../features/marketplace/marketplace_screens.dart';
import '../features/messages/conversation_screen.dart';
import '../features/notifications/notifications_screen.dart';
import '../features/parcels/create_parcel_screen.dart';
import '../features/parcels/parcel_detail_screen.dart';
import '../features/payments/payment_deep_link_listener.dart';
import '../features/support/create_ticket_screen.dart';
import '../features/support/support_screen.dart';
import '../features/support/ticket_detail_screen.dart';
import '../features/trips/create_trip_screen.dart';
import '../features/trips/trip_detail_screen.dart';
import '../features/wallet/wallet_screen.dart';
import '../shared/models/conversation.dart';
import '../shared/models/parcel.dart';
import '../shared/models/trip.dart';
import '../shared/design_system/gallery/colitrip_gallery.dart';
import 'main_shell.dart';
import 'providers.dart';
import 'theme.dart';

/// Routeur applicatif. Garde d'auth : redirige vers `/login` si non connecté,
/// vers `/` si connecté. Menu **compte unique** identique pour tous.
final routerProvider = Provider<GoRouter>((ref) {
  // Rafraîchit le routeur quand la session change (login/logout/restauration).
  final refresh = ValueNotifier<int>(0);
  ref.listen(sessionProvider, (_, __) => refresh.value++);
  ref.onDispose(refresh.dispose);

  return GoRouter(
    initialLocation: '/',
    refreshListenable: refresh,
    redirect: (context, state) {
      final session = ref.read(sessionProvider);
      final location = state.matchedLocation;
      // Galerie interne du design system : accessible sans session, en debug
      // uniquement (la route n'existe pas en release — voir plus bas).
      if (kDebugMode && location == '/__ds') return null;
      final atAuth = location == '/login' || location == '/register';

      if (session.status == SessionStatus.unknown) {
        return location == '/splash' ? null : '/splash';
      }
      if (!session.isAuthenticated) {
        return atAuth ? null : '/login';
      }
      if (atAuth || location == '/splash') return '/';
      return null;
    },
    routes: [
      GoRoute(path: '/splash', builder: (_, __) => const _SplashScreen()),
      GoRoute(path: '/login', builder: (_, __) => const LoginScreen()),
      GoRoute(path: '/register', builder: (_, __) => const RegisterScreen()),
      // La coquille principale est enveloppée par l'écouteur de deep links de
      // paiement : les retours `coligo://payment/...` de Stripe Checkout sont
      // captés globalement, quel que soit l'écran affiché par-dessus.
      GoRoute(
        path: '/',
        builder: (_, __) =>
            const PaymentDeepLinkListener(child: MainShell()),
      ),
      GoRoute(
          path: '/account/edit',
          builder: (_, __) => const EditAccountScreen()),
      GoRoute(path: '/wallet', builder: (_, __) => const WalletScreen()),
      GoRoute(path: '/bookings', builder: (_, __) => const BookingsScreen()),
      GoRoute(
        path: '/bookings/:id',
        builder: (_, state) =>
            BookingDetailScreen(bookingId: state.pathParameters['id']!),
      ),
      GoRoute(
        path: '/messages/:bookingId',
        builder: (_, state) {
          final conv = state.extra is Conversation
              ? state.extra as Conversation
              : null;
          return ConversationScreen(
            bookingId: state.pathParameters['bookingId']!,
            title: conv?.otherUserName,
          );
        },
      ),
      GoRoute(
          path: '/notifications',
          builder: (_, __) => const NotificationsScreen()),
      GoRoute(path: '/kyc', builder: (_, __) => const KycScreen()),
      GoRoute(path: '/support', builder: (_, __) => const SupportScreen()),
      GoRoute(
          path: '/support/new',
          builder: (_, __) => const CreateTicketScreen()),
      GoRoute(
        path: '/support/:id',
        builder: (_, state) =>
            TicketDetailScreen(ticketId: state.pathParameters['id']!),
      ),
      GoRoute(path: '/legal', builder: (_, __) => const LegalScreen()),
      GoRoute(path: '/travelers', builder: (_, __) => const TravelersScreen()),
      GoRoute(path: '/senders', builder: (_, __) => const SendersScreen()),
      GoRoute(
          path: '/parcels/new',
          builder: (_, __) => const CreateParcelScreen()),
      GoRoute(
        path: '/parcels/:id',
        builder: (_, state) => ParcelDetailScreen(
          parcelId: state.pathParameters['id']!,
          parcel: state.extra is Parcel ? state.extra as Parcel : null,
        ),
      ),
      GoRoute(
          path: '/trips/new', builder: (_, __) => const CreateTripScreen()),
      GoRoute(
        path: '/trips/:id',
        builder: (_, state) => TripDetailScreen(
          tripId: state.pathParameters['id']!,
          trip: state.extra is Trip ? state.extra as Trip : null,
        ),
      ),
      // Galerie interne du design system ColiTrip — **debug uniquement**.
      // Absente du build release ; non liée à la navigation de production.
      if (kDebugMode)
        GoRoute(
          path: '/__ds',
          builder: (_, __) => const ColiTripGalleryScreen(),
        ),
    ],
  );
});

/// Écran de démarrage pendant la restauration de session.
class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: ColiGoTheme.scaffoldBg,
      body: Center(child: CircularProgressIndicator()),
    );
  }
}
