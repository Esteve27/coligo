/// Erreur API normalisée, prête à afficher (message propre, jamais de JSON brut
/// ni de détail Stripe technique — cohérent avec le masquage web PHASE 62).
class ApiException implements Exception {
  const ApiException({
    required this.message,
    this.statusCode,
    this.code,
  });

  final String message;
  final int? statusCode;
  final String? code;

  bool get isUnauthorized => statusCode == 401;
  bool get isServiceUnavailable => statusCode == 503;

  @override
  String toString() => 'ApiException($statusCode, $code): $message';
}
