/// Utilisateur ColiGo — **compte unique**.
///
/// `role` ne distingue que **admin** vs utilisateur ; il n'existe PAS de « compte
/// expéditeur » ni « compte voyageur ». Un même compte envoie des colis ET publie
/// des trajets. `sender`/`traveler` n'apparaissent qu'au niveau transactionnel
/// (position dans une réservation), jamais comme type de compte.
class AuthUser {
  const AuthUser({
    required this.id,
    required this.firstName,
    required this.lastName,
    required this.email,
    this.phone,
    this.country,
    this.city,
    this.isKycVerified = false,
    this.trustScore,
    this.role,
  });

  final String id;
  final String firstName;
  final String lastName;
  final String email;
  final String? phone;
  final String? country;
  final String? city;
  final bool isKycVerified;
  final int? trustScore;

  /// `admin` ou `user` du point de vue produit. Ne pilote aucune capacité
  /// exclusive côté mobile (compte unique).
  final String? role;

  bool get isAdmin => role == 'admin';

  String get displayName => '$firstName $lastName'.trim();

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    return AuthUser(
      id: '${json['id']}',
      firstName: (json['firstName'] ?? '').toString(),
      lastName: (json['lastName'] ?? '').toString(),
      email: (json['email'] ?? '').toString(),
      phone: json['phone']?.toString(),
      country: json['country']?.toString(),
      city: json['city']?.toString(),
      isKycVerified: json['isKycVerified'] == true,
      trustScore:
          json['trustScore'] is num ? (json['trustScore'] as num).toInt() : null,
      role: json['role']?.toString(),
    );
  }
}
