import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/data/coligo_countries.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/create_parcel_request.dart';
import '../../shared/widgets/country_city_field.dart';

/// Catégories envoyées telles quelles au backend (champ libre `category`).
const _categories = <String>[
  'documents',
  'clothes',
  'electronics',
  'food',
  'gift',
  'other',
];

const _totalSteps = 4;

/// Publier un colis (PHASE 91-D) — **parcours multi-étapes** « Ligne claire ».
///
/// Remplace le formulaire monolithique par 4 étapes (Trajet · Colis ·
/// Destinataire · Récapitulatif) avec validation locale par étape, données
/// conservées entre les étapes, confirmation d'abandon et récapitulatif avant
/// publication. **Le payload `POST /parcels` est strictement identique** à
/// l'ancien écran (aucune règle métier ni tarifaire modifiée).
class CreateParcelScreen extends ConsumerStatefulWidget {
  const CreateParcelScreen({super.key});

  @override
  ConsumerState<CreateParcelScreen> createState() => _CreateParcelScreenState();
}

class _CreateParcelScreenState extends ConsumerState<CreateParcelScreen> {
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

  int _step = 0;
  bool _submitting = false;
  String? _submitError;

  // Erreurs de validation par champ (affichées inline).
  String? _titleErr, _weightErr, _descErr, _valueErr, _nameErr, _phoneErr;
  bool _complianceErr = false;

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

  bool get _isDirty =>
      _title.text.trim().isNotEmpty ||
      _description.text.trim().isNotEmpty ||
      _declaredValue.text.trim().isNotEmpty ||
      _recipientName.text.trim().isNotEmpty ||
      _recipientPhone.text.trim().isNotEmpty ||
      _weight.text.trim() != '1' ||
      _compliance ||
      _step != 0;

  // ── Validation ──────────────────────────────────────────────────────────

  bool _validateParcel() {
    final s = AppStrings.of(context);
    final titleErr = _title.text.trim().isEmpty ? s.fieldRequired : null;
    final w = double.tryParse(_weight.text.trim().replaceAll(',', '.'));
    final weightErr = (w == null || w < 0.1) ? s.positiveNumberError : null;
    final descErr = _description.text.trim().isEmpty ? s.fieldRequired : null;
    setState(() {
      _titleErr = titleErr;
      _weightErr = weightErr;
      _descErr = descErr;
    });
    return titleErr == null && weightErr == null && descErr == null;
  }

  bool _validateRecipient() {
    final s = AppStrings.of(context);
    final v = double.tryParse(_declaredValue.text.trim().replaceAll(',', '.'));
    final valueErr = (v == null || v < 0) ? s.positiveNumberError : null;
    final nameErr = _recipientName.text.trim().isEmpty ? s.fieldRequired : null;
    final phoneErr = _recipientPhone.text.trim().isEmpty ? s.fieldRequired : null;
    final compErr = !_compliance;
    setState(() {
      _valueErr = valueErr;
      _nameErr = nameErr;
      _phoneErr = phoneErr;
      _complianceErr = compErr;
    });
    return valueErr == null && nameErr == null && phoneErr == null && !compErr;
  }

  // ── Navigation entre étapes ─────────────────────────────────────────────

  void _next() {
    FocusScope.of(context).unfocus();
    switch (_step) {
      case 0:
        setState(() => _step = 1);
      case 1:
        if (_validateParcel()) setState(() => _step = 2);
      case 2:
        if (_validateRecipient()) setState(() => _step = 3);
    }
  }

  void _goToStep(int step) {
    FocusScope.of(context).unfocus();
    setState(() => _step = step);
  }

  void _handleBack() {
    if (_submitting) return;
    if (_step > 0) {
      setState(() => _step--);
      return;
    }
    if (_isDirty) {
      _confirmAbandon();
      return;
    }
    if (context.canPop()) context.pop();
  }

  Future<void> _confirmAbandon() async {
    final s = AppStrings.of(context);
    final leave = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(s.abandonTitle),
        content: Text(s.abandonMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: Text(s.abandonCancel),
          ),
          TextButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(
              s.abandonConfirm,
              style: const TextStyle(color: ColiTripColors.error),
            ),
          ),
        ],
      ),
    );
    if (leave == true && mounted && context.canPop()) context.pop();
  }

  // ── Publication ─────────────────────────────────────────────────────────

  Future<void> _submit() async {
    if (_submitting) return; // anti double-tap
    final s = AppStrings.of(context);
    if (!_validateParcel()) {
      setState(() => _step = 1);
      return;
    }
    if (!_validateRecipient()) {
      setState(() => _step = 2);
      return;
    }
    final userId = ref.read(sessionProvider).user?.id;
    if (userId == null) return;

    FocusScope.of(context).unfocus();
    setState(() {
      _submitting = true;
      _submitError = null;
    });

    // Calcul identique à l'écran historique — aucune règle tarifaire modifiée.
    final rate = _departure.fallbackUsdRate;
    final declaredLocal =
        double.tryParse(_declaredValue.text.trim().replaceAll(',', '.')) ?? 0;
    final declaredUsd = rate > 0 ? declaredLocal / rate : 0;

    final request = CreateParcelRequest(
      senderId: userId,
      title: _title.text.trim(),
      category: _category,
      description: _description.text.trim(),
      weightKg: double.parse(_weight.text.trim().replaceAll(',', '.')),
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
      showColiTripSnack(context, s.parcelCreated, tone: ColiTripTone.success);
      context.pop();
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _submitError = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(() => _submitError =
          s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  // ── Construction ────────────────────────────────────────────────────────

  ({String title, String subtitle}) _stepMeta(AppStrings s) {
    switch (_step) {
      case 0:
        return (title: s.parcelStepRouteTitle, subtitle: s.parcelStepRouteSubtitle);
      case 1:
        return (title: s.parcelStepParcelTitle, subtitle: s.parcelStepParcelSubtitle);
      case 2:
        return (
          title: s.parcelStepRecipientTitle,
          subtitle: s.parcelStepRecipientSubtitle
        );
      default:
        return (
          title: s.parcelStepSummaryTitle,
          subtitle: s.parcelStepSummarySubtitle
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final meta = _stepMeta(s);

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: PopScope(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) _handleBack();
        },
        child: SafeArea(
          bottom: false,
          child: Column(
            children: [
              ColiTripScreenHeader(
                title: meta.title,
                subtitle: meta.subtitle,
                onBack: _handleBack,
              ),
              _StepProgress(current: _step + 1, total: _totalSteps),
              Expanded(
                child: AnimatedSwitcher(
                  duration: ColiTripMotion.resolve(context, ColiTripMotion.fast),
                  child: KeyedSubtree(
                    key: ValueKey(_step),
                    child: _buildStep(s),
                  ),
                ),
              ),
              _BottomBar(
                label: _step < _totalSteps - 1 ? s.continueCta : s.publishParcelFinal,
                icon: _step < _totalSteps - 1 ? LucideIcons.arrowRight : LucideIcons.packagePlus,
                loading: _submitting,
                onPressed: _step < _totalSteps - 1 ? _next : _submit,
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStep(AppStrings s) {
    switch (_step) {
      case 0:
        return _routeStep(s);
      case 1:
        return _parcelStep(s);
      case 2:
        return _recipientStep(s);
      default:
        return _summaryStep(s);
    }
  }

  static const _pad = EdgeInsets.fromLTRB(
    ColiTripSpacing.screenHMargin,
    ColiTripSpacing.s8,
    ColiTripSpacing.screenHMargin,
    ColiTripSpacing.s24,
  );

  // Étape 1 — Trajet.
  Widget _routeStep(AppStrings s) {
    return ListView(
      padding: _pad,
      children: [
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
        const SizedBox(height: ColiTripSpacing.s16),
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
        const SizedBox(height: ColiTripSpacing.s24),
        ColiTripObjectCard(child: _routePreview()),
      ],
    );
  }

  Widget _routePreview() => ColiTripRouteLine(
        orientation: Axis.vertical,
        points: [
          ColiTripRoutePoint(
            label: _departureCity,
            sublabel: _departure.name,
            state: ColiTripNodeState.active,
          ),
          ColiTripRoutePoint(
            label: _arrivalCity,
            sublabel: _arrival.name,
            state: ColiTripNodeState.future,
          ),
        ],
      );

  // Étape 2 — Colis.
  Widget _parcelStep(AppStrings s) {
    return ListView(
      padding: _pad,
      children: [
        ColiTripTextField(
          controller: _title,
          label: s.parcelTitle,
          enabled: !_submitting,
          errorText: _titleErr,
          textInputAction: TextInputAction.next,
          onChanged: (_) => _clear(() => _titleErr = null),
        ),
        const SizedBox(height: ColiTripSpacing.s20),
        Text(s.category, style: ColiTripTypography.labelMedium),
        const SizedBox(height: ColiTripSpacing.s8),
        Wrap(
          spacing: ColiTripSpacing.s8,
          runSpacing: ColiTripSpacing.s8,
          children: [
            for (final c in _categories)
              ColiTripFilterChip(
                label: s.parcelCategoryLabel(c),
                selected: _category == c,
                onSelected: (_) => setState(() => _category = c),
              ),
          ],
        ),
        const SizedBox(height: ColiTripSpacing.s20),
        ColiTripTextField(
          controller: _weight,
          label: s.weightKgLabel,
          enabled: !_submitting,
          errorText: _weightErr,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          onChanged: (_) => _clear(() => _weightErr = null),
        ),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripTextField(
          controller: _description,
          label: s.description,
          enabled: !_submitting,
          errorText: _descErr,
          maxLines: 4,
          onChanged: (_) => _clear(() => _descErr = null),
        ),
      ],
    );
  }

  // Étape 3 — Destinataire.
  Widget _recipientStep(AppStrings s) {
    return ListView(
      padding: _pad,
      children: [
        ColiTripAmountField(
          controller: _declaredValue,
          label: s.declaredValue,
          currency: _departure.currency,
          errorText: _valueErr,
          onChanged: (_) => _clear(() => _valueErr = null),
        ),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripTextField(
          controller: _recipientName,
          label: s.recipientName,
          enabled: !_submitting,
          errorText: _nameErr,
          textInputAction: TextInputAction.next,
          onChanged: (_) => _clear(() => _nameErr = null),
        ),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripTextField(
          controller: _recipientPhone,
          label: s.recipientPhone,
          enabled: !_submitting,
          errorText: _phoneErr,
          keyboardType: TextInputType.phone,
          onChanged: (_) => _clear(() => _phoneErr = null),
        ),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripBanner.info(s.recipientPrivacyNote),
        const SizedBox(height: ColiTripSpacing.s16),
        _ComplianceCheck(
          value: _compliance,
          error: _complianceErr,
          label: s.complianceConfirm,
          errorLabel: s.complianceRequired,
          onChanged: (v) => setState(() {
            _compliance = v;
            if (v) _complianceErr = false;
          }),
        ),
      ],
    );
  }

  // Étape 4 — Récapitulatif.
  Widget _summaryStep(AppStrings s) {
    final locale = Localizations.localeOf(context).languageCode;
    return ListView(
      padding: _pad,
      children: [
        if (_submitError != null) ...[
          ColiTripBanner.error(_submitError!),
          const SizedBox(height: ColiTripSpacing.s16),
        ],
        // Trajet.
        ColiTripSection(
          title: s.parcelStepRouteTitle,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(0),
          ),
          child: ColiTripObjectCard(child: _routePreview()),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        // Colis.
        ColiTripSection(
          title: s.parcelStepParcelTitle,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(1),
          ),
          child: Column(
            children: [
              _SummaryRow(label: s.parcelTitle, value: _title.text.trim()),
              _SummaryRow(
                  label: s.category, value: s.parcelCategoryLabel(_category)),
              _SummaryRow(
                  label: s.weightKgLabel, value: '${_weight.text.trim()} kg'),
              if (_description.text.trim().isNotEmpty)
                _SummaryRow(
                    label: s.description, value: _description.text.trim()),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        // Destinataire.
        ColiTripSection(
          title: s.parcelStepRecipientTitle,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(2),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              _SummaryRow(
                  label: s.recipientName, value: _recipientName.text.trim()),
              _SummaryRow(
                  label: s.recipientPhone, value: _recipientPhone.text.trim()),
              _SummaryRow(
                label: s.declaredValue,
                value: _declaredValue.text.trim().isEmpty
                    ? '—'
                    : '${_declaredValue.text.trim()} ${_departure.currency}',
              ),
              const SizedBox(height: ColiTripSpacing.s8),
              Row(
                children: [
                  const Icon(LucideIcons.eyeOff,
                      size: ColiTripIconSizes.inline,
                      color: ColiTripColors.inkTertiary),
                  const SizedBox(width: ColiTripSpacing.s8),
                  Expanded(
                    child: Text(s.recipientHiddenFromTravelers,
                        style: ColiTripTypography.caption),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        ColiTripBanner.info(s.parcelSummaryVisibilityNote),
        const SizedBox(height: ColiTripSpacing.s8),
        Text(
          '${s.parcelCreatedOn} ${Fmt.date(DateTime.now(), locale)}',
          style: ColiTripTypography.caption,
        ),
      ],
    );
  }

  void _clear(VoidCallback mutate) {
    setState(mutate);
  }
}

/// Barre de progression discrète : segments + « Étape n / total ».
class _StepProgress extends StatelessWidget {
  const _StepProgress({required this.current, required this.total});

  final int current;
  final int total;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Padding(
      padding: const EdgeInsets.fromLTRB(
        ColiTripSpacing.screenHMargin,
        0,
        ColiTripSpacing.screenHMargin,
        ColiTripSpacing.s12,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              for (var i = 0; i < total; i++) ...[
                if (i > 0) const SizedBox(width: ColiTripSpacing.s4),
                Expanded(
                  child: Container(
                    height: 4,
                    decoration: BoxDecoration(
                      color: i < current
                          ? ColiTripColors.brandPrimary
                          : ColiTripColors.borderSubtle,
                      borderRadius: BorderRadius.circular(ColiTripRadius.pill),
                    ),
                  ),
                ),
              ],
            ],
          ),
          const SizedBox(height: ColiTripSpacing.s8),
          Text(s.parcelStepProgress(current, total),
              style: ColiTripTypography.caption),
        ],
      ),
    );
  }
}

/// Barre d'action bas d'écran (surface app, filet supérieur, SafeArea, pouce).
class _BottomBar extends StatelessWidget {
  const _BottomBar({
    required this.label,
    required this.icon,
    required this.loading,
    required this.onPressed,
  });

  final String label;
  final IconData icon;
  final bool loading;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.appBackground,
        border: Border(top: ColiTripBorders.subtle),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s12,
            ColiTripSpacing.screenHMargin,
            ColiTripSpacing.s12,
          ),
          child: ColiTripPrimaryButton(
            label: label,
            icon: icon,
            loading: loading,
            onPressed: onPressed,
          ),
        ),
      ),
    );
  }
}

/// Case de conformité (design system) : erreur associée sémantiquement.
class _ComplianceCheck extends StatelessWidget {
  const _ComplianceCheck({
    required this.value,
    required this.error,
    required this.label,
    required this.errorLabel,
    required this.onChanged,
  });

  final bool value;
  final bool error;
  final String label;
  final String errorLabel;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      checked: value,
      label: label,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          InkWell(
            onTap: () => onChanged(!value),
            borderRadius: ColiTripRadius.mdAll,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Checkbox(
                    value: value,
                    onChanged: (v) => onChanged(v ?? false),
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                  const SizedBox(width: ColiTripSpacing.s8),
                  Expanded(
                    child: Padding(
                      padding: const EdgeInsets.only(top: ColiTripSpacing.s12),
                      child: Text(label, style: ColiTripTypography.bodyMedium),
                    ),
                  ),
                ],
              ),
            ),
          ),
          if (error)
            Padding(
              padding: const EdgeInsets.only(left: ColiTripSpacing.s4, top: 2),
              child: Text(
                errorLabel,
                style: ColiTripTypography.caption
                    .copyWith(color: ColiTripColors.error),
              ),
            ),
        ],
      ),
    );
  }
}

/// Ligne label / valeur du récapitulatif.
class _SummaryRow extends StatelessWidget {
  const _SummaryRow({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: ColiTripSpacing.s8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 120,
            child: Text(label, style: ColiTripTypography.bodySmall),
          ),
          Expanded(
            child: Text(
              value.isEmpty ? '—' : value,
              style: ColiTripTypography.labelLarge,
            ),
          ),
        ],
      ),
    );
  }
}
