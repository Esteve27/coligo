/// Liste de pays ColiGo — **portée telle quelle depuis le web**
/// (`apps/web/src/app/trips/new/page.tsx`) pour créer colis et trajets avec des
/// valeurs cohérentes (devise, taux USD de repli, villes). Aucune règle métier
/// inventée : mêmes `apiValue`, mêmes devises, mêmes taux de repli que le web.
class CountryOption {
  const CountryOption({
    required this.name,
    required this.apiValue,
    required this.currency,
    required this.fallbackUsdRate,
    required this.cities,
  });

  /// Libellé affiché (français, comme le web).
  final String name;

  /// Valeur envoyée au backend (`departureCountry` / `arrivalCountry`).
  final String apiValue;

  /// Devise locale (ISO), utilisée pour `declaredValueCurrency` / `paymentCurrency`.
  final String currency;

  /// Taux de repli : 1 USD = `fallbackUsdRate` unités de devise locale.
  final double fallbackUsdRate;

  final List<String> cities;
}

const List<CountryOption> coligoCountries = [
  CountryOption(
    name: 'Canada',
    apiValue: 'Canada',
    currency: 'CAD',
    fallbackUsdRate: 1.36,
    cities: ['Montréal - YUL', 'Québec - YQB', 'Toronto - YYZ', 'Ottawa - YOW'],
  ),
  CountryOption(
    name: 'France',
    apiValue: 'France',
    currency: 'EUR',
    fallbackUsdRate: 0.92,
    cities: ['Paris - CDG', 'Paris - ORY', 'Lyon - LYS', 'Marseille - MRS'],
  ),
  CountryOption(
    name: 'Belgique',
    apiValue: 'Belgium',
    currency: 'EUR',
    fallbackUsdRate: 0.92,
    cities: ['Bruxelles - BRU', 'Charleroi - CRL', 'Liège - LGG', 'Anvers - ANR'],
  ),
  CountryOption(
    name: 'Bénin',
    apiValue: 'Benin',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Cotonou - COO'],
  ),
  CountryOption(
    name: 'Sénégal',
    apiValue: 'Senegal',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Dakar - DSS', 'Cap Skirring - CSK'],
  ),
  CountryOption(
    name: 'Cameroun',
    apiValue: 'Cameroon',
    currency: 'XAF',
    fallbackUsdRate: 565,
    cities: ['Douala - DLA', 'Yaoundé - NSI', 'Garoua - GOU'],
  ),
  CountryOption(
    name: 'Cote Ivoire',
    apiValue: "Cote d'Ivoire",
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Abidjan - ABJ', 'Bouaké - BYK', 'San-Pédro - SPY'],
  ),
  CountryOption(
    name: 'Mali',
    apiValue: 'Mali',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Bamako - BKO', 'Gao - GAQ', 'Kayes - KYS'],
  ),
  CountryOption(
    name: 'Togo',
    apiValue: 'Togo',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Lomé - LFW', 'Niamtougou - LRL'],
  ),
  CountryOption(
    name: 'Burkina Faso',
    apiValue: 'Burkina Faso',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Ouagadougou - OUA', 'Bobo-Dioulasso - BOY'],
  ),
  CountryOption(
    name: 'Niger',
    apiValue: 'Niger',
    currency: 'XOF',
    fallbackUsdRate: 565,
    cities: ['Niamey - NIM', 'Agadez - AJY'],
  ),
  CountryOption(
    name: 'Guinée',
    apiValue: 'Guinea',
    currency: 'GNF',
    fallbackUsdRate: 8600,
    cities: ['Conakry - CKY', 'Kankan - KNN', 'Labé - LEK'],
  ),
  CountryOption(
    name: 'Royaume-Uni',
    apiValue: 'United Kingdom',
    currency: 'GBP',
    fallbackUsdRate: 0.79,
    cities: ['Londres - LHR', 'Londres - LGW', 'Manchester - MAN', 'Birmingham - BHX'],
  ),
  CountryOption(
    name: 'Allemagne',
    apiValue: 'Germany',
    currency: 'EUR',
    fallbackUsdRate: 0.92,
    cities: ['Berlin - BER', 'Francfort - FRA', 'Munich - MUC', 'Düsseldorf - DUS'],
  ),
  CountryOption(
    name: 'Italie',
    apiValue: 'Italy',
    currency: 'EUR',
    fallbackUsdRate: 0.92,
    cities: ['Rome - FCO', 'Milan - MXP', 'Venise - VCE', 'Naples - NAP'],
  ),
];

/// Retrouve un pays par son libellé ou son `apiValue`, avec repli sur le premier.
CountryOption countryByName(String? name) {
  return coligoCountries.firstWhere(
    (c) => c.name == name || c.apiValue == name,
    orElse: () => coligoCountries.first,
  );
}
