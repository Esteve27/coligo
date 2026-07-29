import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/data/coligo_countries.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/create_trip_request.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/country_city_field.dart';

/// Publier un trajet — appel API réel `POST /trips`. Tout compte peut publier ;
/// le backend exige une **identité KYC vérifiée** (403 `TRAVELER_KYC_REQUIRED`
/// sinon, géré explicitement ici). Réf. web `/trips/new`.
class CreateTripScreen extends ConsumerStatefulWidget {
  const CreateTripScreen({super.key});

  @override
  ConsumerState<CreateTripScreen> createState() => _CreateTripScreenState();
}

class _CreateTripScreenState extends ConsumerState<CreateTripScreen> {
  final _formKey = GlobalKey<FormState>();
  final _weight = TextEditingController(text: '5');
  final _customPrice = TextEditingController();
  final _notes = TextEditingController();

  CountryOption _departure = coligoCountries.first;
  String _departureCity = coligoCountries.first.cities.first;
  CountryOption _arrival = coligoCountries[3];
  String _arrivalCity = coligoCountries[3].cities.first;
  DateTime _departureDate = DateTime.now();
  DateTime _arrivalDate = DateTime.now();
  bool _loading = false;

  @override
  void dispose() {
    _weight.dispose();
    _customPrice.dispose();
    _notes.dispose();
    super.dispose();
  }

  Future<void> _pickDate({required bool departure}) async {
    final now = DateTime.now();
    final initial = departure ? _departureDate : _arrivalDate;
    final picked = await showDatePicker(
      context: context,
      initialDate: initial.isBefore(now) ? now : initial,
      firstDate: now,
      lastDate: now.add(const Duration(days: 365 * 2)),
    );
    if (picked == null) return;
    setState(() {
      if (departure) {
        _departureDate = picked;
        if (_arrivalDate.isBefore(picked)) _arrivalDate = picked;
      } else {
        _arrivalDate = picked;
      }
    });
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
    if (_arrivalDate.isBefore(_departureDate)) {
      _showError(s.dateOrderError);
      return;
    }
    final userId = ref.read(sessionProvider).user?.id;
    if (userId == null) return;

    FocusScope.of(context).unfocus();
    setState(() => _loading = true);

    final iso = DateFormat('yyyy-MM-dd');
    final customPrice = double.tryParse(_customPrice.text.trim());

    final request = CreateTripRequest(
      travelerId: userId,
      departureCountry: _departure.apiValue,
      departureCity: _departureCity,
      arrivalCountry: _arrival.apiValue,
      arrivalCity: _arrivalCity,
      departureDate: iso.format(_departureDate),
      arrivalDate: iso.format(_arrivalDate),
      availableWeightKg: double.parse(_weight.text.trim()),
      customPricePerKgUsd: (customPrice != null && customPrice > 0) ? customPrice : null,
      notes: _notes.text.trim(),
    );

    try {
      await ref.read(tripServiceProvider).create(request);
      ref.invalidate(myTripsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.tripCreated),
          backgroundColor: ColiGoTheme.success,
        ));
      context.pop();
    } on ApiException catch (e) {
      // Cas métier : identité non vérifiée → proposer le parcours KYC.
      if (e.code == 'TRAVELER_KYC_REQUIRED' || e.statusCode == 403) {
        _showKycRequired(e.message);
      } else {
        _showError(e.message);
      }
    } catch (_) {
      _showError(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(message),
        backgroundColor: ColiGoTheme.danger,
      ));
  }

  void _showKycRequired(String message) {
    if (!mounted) return;
    final s = AppStrings.of(context);
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(
        content: Text(message),
        duration: const Duration(seconds: 6),
        action: SnackBarAction(
          label: s.verifyIdentity,
          onPressed: () => context.push('/kyc'),
        ),
      ));
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;
    final dateFmt = DateFormat.yMMMd(locale);

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.createTrip,
            subtitle: s.tr('Renseignez votre trajet.', 'Enter your trip details.'),
          ),
          Expanded(
            child: Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
            ColigoSectionCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
            ColigoFieldSectionLabel(s.tr('Itinéraire', 'Route')),
            const SizedBox(height: 12),
            CountryCityField(
              countryLabel: s.tr('Pays de départ', 'From country'),
              cityLabel: s.tr('Ville de départ', 'From city'),
              country: _departure,
              city: _departureCity,
              onCountry: (c) => setState(() {
                _departure = c;
                _departureCity = c.cities.first;
              }),
              onCity: (v) => setState(() => _departureCity = v),
            ),
            const SizedBox(height: 14),
            CountryCityField(
              countryLabel: s.tr('Pays d’arrivée', 'To country'),
              cityLabel: s.tr('Ville d’arrivée', 'To city'),
              country: _arrival,
              city: _arrivalCity,
              onCountry: (c) => setState(() {
                _arrival = c;
                _arrivalCity = c.cities.first;
              }),
              onCity: (v) => setState(() => _arrivalCity = v),
            ),
            const SizedBox(height: 14),
            ColigoFieldSectionLabel(s.tr('Dates & capacité', 'Dates & capacity')),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _DateField(
                    label: s.departureDate,
                    value: dateFmt.format(_departureDate),
                    onTap: _loading ? null : () => _pickDate(departure: true),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _DateField(
                    label: s.arrivalDate,
                    value: dateFmt.format(_arrivalDate),
                    onTap: _loading ? null : () => _pickDate(departure: false),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _weight,
              enabled: !_loading,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: s.availableWeightKgLabel),
              validator: (v) {
                final n = double.tryParse((v ?? '').trim());
                if (n == null || n < 0.1) return s.positiveNumberError;
                return null;
              },
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _customPrice,
              enabled: !_loading,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: s.customPriceLabel,
                helperText: s.customPriceHint,
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _notes,
              enabled: !_loading,
              maxLines: 2,
              decoration: InputDecoration(labelText: '${s.notes} (${s.optional})'),
            ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ColigoPrimaryButton(
              label: s.createTrip,
              icon: LucideIcons.plane,
              loading: _loading,
              loadingLabel: s.tr('Publication...', 'Publishing...'),
              onPressed: _submit,
            ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Champ « date » en lecture seule qui ouvre un sélecteur au tap.
class _DateField extends StatelessWidget {
  const _DateField({required this.label, required this.value, required this.onTap});

  final String label;
  final String value;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: InputDecorator(
        decoration: InputDecoration(labelText: label, isDense: true),
        child: Text(value, style: const TextStyle(fontSize: 14)),
      ),
    );
  }
}
