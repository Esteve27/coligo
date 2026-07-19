import 'package:flutter/material.dart';

import '../data/coligo_countries.dart';

/// Sélecteur pays + ville (données ColiGo portées du web). Le parent détient
/// l'état ; ce widget n'affiche que les listes déroulantes.
class CountryCityField extends StatelessWidget {
  const CountryCityField({
    super.key,
    required this.countryLabel,
    required this.cityLabel,
    required this.country,
    required this.city,
    required this.onCountry,
    required this.onCity,
  });

  final String countryLabel;
  final String cityLabel;
  final CountryOption country;
  final String city;
  final ValueChanged<CountryOption> onCountry;
  final ValueChanged<String> onCity;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: DropdownButtonFormField<String>(
            initialValue: country.name,
            isExpanded: true,
            decoration: InputDecoration(labelText: countryLabel, isDense: true),
            items: coligoCountries
                .map((c) => DropdownMenuItem(value: c.name, child: Text(c.name)))
                .toList(),
            onChanged: (name) {
              if (name == null) return;
              onCountry(countryByName(name));
            },
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: DropdownButtonFormField<String>(
            initialValue: country.cities.contains(city) ? city : country.cities.first,
            isExpanded: true,
            decoration: InputDecoration(labelText: cityLabel, isDense: true),
            items: country.cities
                .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                .toList(),
            onChanged: (v) {
              if (v != null) onCity(v);
            },
          ),
        ),
      ],
    );
  }
}
