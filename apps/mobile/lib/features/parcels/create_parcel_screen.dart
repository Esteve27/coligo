import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/data/coligo_countries.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/create_parcel_request.dart';
import '../../shared/ui/coligo_ui.dart';
import '../../shared/widgets/country_city_field.dart';

/// Envoyer un colis — appel API réel `POST /parcels`. Formulaire simple (pas de
/// scan IA, assurance, ni upload dans cette phase). Réf. web `/parcels/new`.
class CreateParcelScreen extends ConsumerStatefulWidget {
  const CreateParcelScreen({super.key});

  @override
  ConsumerState<CreateParcelScreen> createState() => _CreateParcelScreenState();
}

/// Catégories envoyées telles quelles au backend (champ libre `category`).
const _categories = <String>[
  'documents',
  'clothes',
  'electronics',
  'food',
  'gift',
  'other',
];

class _CreateParcelScreenState extends ConsumerState<CreateParcelScreen> {
  final _formKey = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _description = TextEditingController();
  final _weight = TextEditingController(text: '1');
  final _declaredValue = TextEditingController();
  final _recipientName = TextEditingController();
  final _recipientPhone = TextEditingController();

  String _category = _categories.first;
  CountryOption _departure = coligoCountries.first;
  String _departureCity = coligoCountries.first.cities.first;
  CountryOption _arrival = coligoCountries[3]; // Bénin par défaut, comme le web
  String _arrivalCity = coligoCountries[3].cities.first;
  bool _compliance = false;
  bool _loading = false;

  @override
  void dispose() {
    _title.dispose();
    _description.dispose();
    _weight.dispose();
    _declaredValue.dispose();
    _recipientName.dispose();
    _recipientPhone.dispose();
    super.dispose();
  }

  String _categoryLabel(AppStrings s, String key) {
    switch (key) {
      case 'documents':
        return s.tr('Documents', 'Documents');
      case 'clothes':
        return s.tr('Vêtements', 'Clothes');
      case 'electronics':
        return s.tr('Électronique', 'Electronics');
      case 'food':
        return s.tr('Alimentaire', 'Food');
      case 'gift':
        return s.tr('Cadeau', 'Gift');
      default:
        return s.tr('Autre', 'Other');
    }
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
    if (!_compliance) {
      _showError(s.complianceRequired);
      return;
    }
    final userId = ref.read(sessionProvider).user?.id;
    if (userId == null) return;

    FocusScope.of(context).unfocus();
    setState(() => _loading = true);

    final rate = _departure.fallbackUsdRate;
    final declaredLocal = double.tryParse(_declaredValue.text.trim()) ?? 0;
    final declaredUsd = rate > 0 ? declaredLocal / rate : 0;

    final request = CreateParcelRequest(
      senderId: userId,
      title: _title.text.trim(),
      category: _category,
      description: _description.text.trim(),
      weightKg: double.parse(_weight.text.trim()),
      declaredValueLocal: declaredLocal,
      declaredValueCurrency: _departure.currency,
      declaredValueUsd: double.parse(declaredUsd.toStringAsFixed(2)),
      paymentCurrency: _departure.currency,
      exchangeRateFromUsd: rate,
      departureCountry: _departure.apiValue,
      departureCity: _departureCity,
      arrivalCountry: _arrival.apiValue,
      arrivalCity: _arrivalCity,
      recipientName: _recipientName.text.trim(),
      recipientPhone: _recipientPhone.text.trim(),
    );

    try {
      await ref.read(parcelServiceProvider).create(request);
      ref.invalidate(myParcelsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.parcelCreated),
          backgroundColor: ColiGoTheme.success,
        ));
      context.pop();
    } on ApiException catch (e) {
      _showError(e.message);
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

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.createParcel,
            subtitle: s.tr('Décrivez votre envoi.', 'Describe your shipment.'),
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
            ColigoFieldSectionLabel(s.tr('Détails du colis', 'Parcel details')),
            const SizedBox(height: 12),
            TextFormField(
              controller: _title,
              enabled: !_loading,
              decoration: InputDecoration(labelText: s.parcelTitle),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 14),
            DropdownButtonFormField<String>(
              initialValue: _category,
              isExpanded: true,
              decoration: InputDecoration(labelText: s.category),
              items: _categories
                  .map((c) => DropdownMenuItem(
                      value: c, child: Text(_categoryLabel(s, c))))
                  .toList(),
              onChanged: _loading ? null : (v) => setState(() => _category = v ?? _category),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _description,
              enabled: !_loading,
              maxLines: 3,
              decoration: InputDecoration(labelText: s.description),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _weight,
              enabled: !_loading,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(labelText: s.weightKgLabel),
              validator: (v) {
                final n = double.tryParse((v ?? '').trim());
                if (n == null || n < 0.1) return s.positiveNumberError;
                return null;
              },
            ),
            const SizedBox(height: 20),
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
            const SizedBox(height: 20),
            ColigoFieldSectionLabel(
                s.tr('Destinataire & valeur', 'Recipient & value')),
            const SizedBox(height: 12),
            TextFormField(
              controller: _declaredValue,
              enabled: !_loading,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              decoration: InputDecoration(
                labelText: '${s.declaredValue} (${_departure.currency})',
              ),
              validator: (v) {
                final n = double.tryParse((v ?? '').trim());
                if (n == null || n < 0) return s.positiveNumberError;
                return null;
              },
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _recipientName,
              enabled: !_loading,
              textCapitalization: TextCapitalization.words,
              decoration: InputDecoration(labelText: s.recipientName),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _recipientPhone,
              enabled: !_loading,
              keyboardType: TextInputType.phone,
              decoration: InputDecoration(labelText: s.recipientPhone),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 8),
            CheckboxListTile(
              value: _compliance,
              onChanged: _loading ? null : (v) => setState(() => _compliance = v ?? false),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(
                s.complianceConfirm,
                style: const TextStyle(fontSize: 13, color: ColiGoTheme.textMuted),
              ),
            ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ColigoPrimaryButton(
              label: s.createParcel,
              icon: LucideIcons.packagePlus,
              loading: _loading,
              loadingLabel: s.tr('Création...', 'Creating...'),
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
