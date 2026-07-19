import 'package:intl/intl.dart';

/// Formatage d'affichage (dates, poids, montants) tolérant aux valeurs nulles.
class Fmt {
  const Fmt._();

  /// Date courte localisée (ex. « 19 juil. 2026 »). `—` si absente.
  static String date(DateTime? d, String locale) {
    if (d == null) return '—';
    return DateFormat.yMMMd(locale).format(d);
  }

  /// Poids en kg, sans décimale superflue (« 5 kg », « 2.5 kg »). `—` si nul.
  static String weightKg(double? kg) {
    if (kg == null) return '—';
    final s = kg == kg.roundToDouble()
        ? kg.toStringAsFixed(0)
        : kg.toStringAsFixed(1);
    return '$s kg';
  }

  /// Montant + devise (« 9.99 USD »). `null` si le montant est absent.
  static String? money(double? amount, String? currency) {
    if (amount == null) return null;
    final s = amount == amount.roundToDouble()
        ? amount.toStringAsFixed(0)
        : amount.toStringAsFixed(2);
    return currency == null || currency.isEmpty ? s : '$s $currency';
  }

  /// Lieu « Ville, Pays » à partir de fragments optionnels (« ? » si vide).
  static String place(String? city, String? country) {
    final v = [city, country].where(_ok).join(', ');
    return v.isEmpty ? '?' : v;
  }

  /// Route « Ville, Pays → Ville, Pays » à partir de fragments optionnels.
  static String route(String? fromCity, String? fromCountry, String? toCity,
      String? toCountry) {
    final from = [fromCity, fromCountry].where(_ok).join(', ');
    final to = [toCity, toCountry].where(_ok).join(', ');
    if (from.isEmpty && to.isEmpty) return '—';
    return '${from.isEmpty ? '?' : from} → ${to.isEmpty ? '?' : to}';
  }

  static bool _ok(String? v) => v != null && v.isNotEmpty;
}
