import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/data/coligo_countries.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/create_trip_request.dart';
import '../../shared/widgets/country_city_field.dart';

const _totalSteps = 4;

/// Résultat de la vérification KYC pour publier (le backend est source de vérité).
enum _KycGate { ok, verify, pending, rejected }

/// Publier un trajet (PHASE 91-E) — **parcours multi-étapes** « Ligne claire ».
///
/// 4 étapes (Itinéraire · Dates · Capacité & tarif · Récapitulatif) avec
/// validation par étape, données conservées, confirmation d'abandon et
/// **porte KYC** sur le récapitulatif (le backend exige une identité vérifiée —
/// on l'explique avant la soumission sans jamais le contourner). **Le payload
/// `POST /trips` est strictement identique** à l'ancien écran.
class CreateTripScreen extends ConsumerStatefulWidget {
  const CreateTripScreen({super.key});

  @override
  ConsumerState<CreateTripScreen> createState() => _CreateTripScreenState();
}

class _CreateTripScreenState extends ConsumerState<CreateTripScreen> {
  final _weight = TextEditingController(text: '5');
  final _customPrice = TextEditingController();
  final _notes = TextEditingController();

  CountryOption _departure = coligoCountries.first;
  String _departureCity = coligoCountries.first.cities.first;
  CountryOption _arrival = coligoCountries[3];
  String _arrivalCity = coligoCountries[3].cities.first;
  DateTime _departureDate = DateTime.now();
  DateTime _arrivalDate = DateTime.now();

  int _step = 0;
  bool _submitting = false;
  bool _forceVerify = false; // backend a renvoyé un blocage KYC
  String? _submitError;
  String? _weightErr;
  String? _dateErr;

  @override
  void dispose() {
    _weight.dispose();
    _customPrice.dispose();
    _notes.dispose();
    super.dispose();
  }

  bool get _isDirty =>
      _weight.text.trim() != '5' ||
      _customPrice.text.trim().isNotEmpty ||
      _notes.text.trim().isNotEmpty ||
      _departureCity != coligoCountries.first.cities.first ||
      _arrival.apiValue != coligoCountries[3].apiValue ||
      _step != 0;

  // ── Dates ─────────────────────────────────────────────────────────────────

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
      _dateErr = null;
    });
  }

  // ── Validation ──────────────────────────────────────────────────────────

  bool _validateDates() {
    final s = AppStrings.of(context);
    final err = _arrivalDate.isBefore(_departureDate) ? s.dateOrderError : null;
    setState(() => _dateErr = err);
    return err == null;
  }

  bool _validateCapacity() {
    final s = AppStrings.of(context);
    final w = double.tryParse(_weight.text.trim().replaceAll(',', '.'));
    final err = (w == null || w < 0.1) ? s.positiveNumberError : null;
    setState(() => _weightErr = err);
    return err == null;
  }

  // ── Navigation ──────────────────────────────────────────────────────────

  void _next() {
    FocusScope.of(context).unfocus();
    switch (_step) {
      case 0:
        setState(() => _step = 1);
      case 1:
        if (_validateDates()) setState(() => _step = 2);
      case 2:
        if (_validateCapacity()) setState(() => _step = 3);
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
            child: Text(s.abandonConfirm,
                style: const TextStyle(color: ColiTripColors.error)),
          ),
        ],
      ),
    );
    if (leave == true && mounted && context.canPop()) context.pop();
  }

  // ── KYC ───────────────────────────────────────────────────────────────────

  _KycGate _resolveGate(bool verified, String? kycStatus) {
    if (_forceVerify) return _KycGate.verify;
    if (verified) return _KycGate.ok;
    switch (kycStatus) {
      case 'pending':
      case 'under_review':
        return _KycGate.pending;
      case 'rejected':
        return _KycGate.rejected;
      default:
        return _KycGate.verify;
    }
  }

  // ── Publication ─────────────────────────────────────────────────────────

  Future<void> _submit() async {
    if (_submitting) return;
    final s = AppStrings.of(context);
    if (!_validateDates()) {
      setState(() => _step = 1);
      return;
    }
    if (!_validateCapacity()) {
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

    // Payload identique à l'écran historique — aucune règle tarifaire modifiée.
    final iso = DateFormat('yyyy-MM-dd');
    final customPrice =
        double.tryParse(_customPrice.text.trim().replaceAll(',', '.'));

    final request = CreateTripRequest(
      travelerId: userId,
      departureCountry: _departure.apiValue,
      departureCity: _departureCity,
      arrivalCountry: _arrival.apiValue,
      arrivalCity: _arrivalCity,
      departureDate: iso.format(_departureDate),
      arrivalDate: iso.format(_arrivalDate),
      availableWeightKg: double.parse(_weight.text.trim().replaceAll(',', '.')),
      customPricePerKgUsd:
          (customPrice != null && customPrice > 0) ? customPrice : null,
      notes: _notes.text.trim(),
    );

    try {
      await ref.read(tripServiceProvider).create(request);
      ref.invalidate(myTripsProvider);
      if (!mounted) return;
      showColiTripSnack(context, s.tripCreated, tone: ColiTripTone.success);
      context.pop();
    } on ApiException catch (e) {
      if (!mounted) return;
      // Blocage KYC backend : bascule le récap en mode « Vérifier l'identité ».
      if (e.code == 'TRAVELER_KYC_REQUIRED' || e.statusCode == 403) {
        setState(() {
          _forceVerify = true;
          _submitError = null;
        });
      } else {
        setState(() => _submitError = e.message);
      }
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
        return (title: s.tripStepRouteTitle, subtitle: s.tripStepRouteSubtitle);
      case 1:
        return (title: s.tripStepDatesTitle, subtitle: s.tripStepDatesSubtitle);
      case 2:
        return (
          title: s.tripStepCapacityTitle,
          subtitle: s.tripStepCapacitySubtitle
        );
      default:
        return (
          title: s.tripStepSummaryTitle,
          subtitle: s.tripStepSummarySubtitle
        );
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final meta = _stepMeta(s);
    final verified =
        ref.watch(sessionProvider).user?.isKycVerified ?? false;
    final kycStatus = ref.watch(kycStatusProvider).valueOrNull?.status;
    final gate = _resolveGate(verified, kycStatus);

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
                  duration:
                      ColiTripMotion.resolve(context, ColiTripMotion.fast),
                  child: KeyedSubtree(
                    key: ValueKey(_step),
                    child: _buildStep(s, gate),
                  ),
                ),
              ),
              _buildBottomBar(s, gate),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBottomBar(AppStrings s, _KycGate gate) {
    // Étapes 0–2 : « Continuer ».
    if (_step < _totalSteps - 1) {
      return _BottomBar(
        label: s.continueCta,
        icon: LucideIcons.arrowRight,
        loading: false,
        onPressed: _next,
      );
    }
    // Récapitulatif : le CTA dépend de la porte KYC.
    switch (gate) {
      case _KycGate.ok:
        return _BottomBar(
          label: s.publishTripFinal,
          icon: LucideIcons.plane,
          loading: _submitting,
          onPressed: _submit,
        );
      case _KycGate.verify:
      case _KycGate.rejected:
        return _BottomBar(
          label: s.verifyIdentity,
          icon: LucideIcons.shieldCheck,
          loading: false,
          onPressed: () => context.push('/kyc'),
        );
      case _KycGate.pending:
        // Aucun CTA trompeur : publication désactivée tant que l'examen est en
        // cours (le backend refuserait de toute façon).
        return _BottomBar(
          label: s.publishTripFinal,
          icon: LucideIcons.plane,
          loading: false,
          onPressed: null,
        );
    }
  }

  Widget _buildStep(AppStrings s, _KycGate gate) {
    switch (_step) {
      case 0:
        return _routeStep(s);
      case 1:
        return _datesStep(s);
      case 2:
        return _capacityStep(s);
      default:
        return _summaryStep(s, gate);
    }
  }

  static const _pad = EdgeInsets.fromLTRB(
    ColiTripSpacing.screenHMargin,
    ColiTripSpacing.s8,
    ColiTripSpacing.screenHMargin,
    ColiTripSpacing.s24,
  );

  // Étape 1 — Itinéraire.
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

  // Étape 2 — Dates.
  Widget _datesStep(AppStrings s) {
    final locale = Localizations.localeOf(context).languageCode;
    final dateFmt = DateFormat.yMMMd(locale);
    return ListView(
      padding: _pad,
      children: [
        _DateField(
          label: s.departureDate,
          value: dateFmt.format(_departureDate),
          onTap: () => _pickDate(departure: true),
        ),
        const SizedBox(height: ColiTripSpacing.s16),
        _DateField(
          label: s.arrivalDate,
          value: dateFmt.format(_arrivalDate),
          onTap: () => _pickDate(departure: false),
        ),
        if (_dateErr != null) ...[
          const SizedBox(height: ColiTripSpacing.s8),
          Text(_dateErr!,
              style: ColiTripTypography.caption
                  .copyWith(color: ColiTripColors.error)),
        ],
      ],
    );
  }

  // Étape 3 — Capacité & tarif.
  Widget _capacityStep(AppStrings s) {
    final w = double.tryParse(_weight.text.trim().replaceAll(',', '.'));
    return ListView(
      padding: _pad,
      children: [
        ColiTripTextField(
          controller: _weight,
          label: s.availableWeightKgLabel,
          enabled: !_submitting,
          errorText: _weightErr,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          onChanged: (_) => setState(() => _weightErr = null),
        ),
        if (w != null && w > 0) ...[
          const SizedBox(height: ColiTripSpacing.s8),
          Text(
            s.tripCapacityAvailable(Fmt.weightKg(w)),
            style: ColiTripTypography.caption,
          ),
        ],
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripAmountField(
          controller: _customPrice,
          label: s.customPriceLabel,
          currency: 'USD',
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: ColiTripSpacing.s4),
        Text(s.customPriceHint, style: ColiTripTypography.caption),
        const SizedBox(height: ColiTripSpacing.s16),
        ColiTripTextField(
          controller: _notes,
          label: '${s.notes} (${s.optional})',
          enabled: !_submitting,
          maxLines: 3,
        ),
      ],
    );
  }

  // Étape 4 — Récapitulatif.
  Widget _summaryStep(AppStrings s, _KycGate gate) {
    final locale = Localizations.localeOf(context).languageCode;
    final dateFmt = DateFormat.yMMMd(locale);
    final customPrice =
        double.tryParse(_customPrice.text.trim().replaceAll(',', '.'));
    final priceText = (customPrice != null && customPrice > 0)
        ? '${Fmt.money(customPrice, 'USD')}${s.pricePerKgSuffix}'
        : s.tripPriceDefault;

    return ListView(
      padding: _pad,
      children: [
        if (_submitError != null) ...[
          ColiTripBanner.error(_submitError!),
          const SizedBox(height: ColiTripSpacing.s16),
        ],
        _kycBanner(s, gate),
        // Itinéraire.
        ColiTripSection(
          title: s.tripStepRouteTitle,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(0),
          ),
          child: ColiTripObjectCard(child: _routePreview()),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        // Dates.
        ColiTripSection(
          title: s.tripDatesSection,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(1),
          ),
          child: Column(
            children: [
              _SummaryRow(
                  label: s.departureDate, value: dateFmt.format(_departureDate)),
              _SummaryRow(
                  label: s.arrivalDate, value: dateFmt.format(_arrivalDate)),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        // Capacité & tarif.
        ColiTripSection(
          title: s.tripStepCapacityTitle,
          action: ColiTripTertiaryButton(
            label: s.editSection,
            onPressed: () => _goToStep(2),
          ),
          child: Column(
            children: [
              _SummaryRow(
                label: s.availableWeight,
                value: '${_weight.text.trim()} kg',
              ),
              _SummaryRow(label: s.pricePerKg, value: priceText),
              if (_notes.text.trim().isNotEmpty)
                _SummaryRow(label: s.notes, value: _notes.text.trim()),
            ],
          ),
        ),
        const SizedBox(height: ColiTripSpacing.s24),
        ColiTripBanner.info(s.tripSummaryVisibilityNote),
      ],
    );
  }

  Widget _kycBanner(AppStrings s, _KycGate gate) {
    final Widget banner;
    switch (gate) {
      case _KycGate.ok:
        return const SizedBox.shrink();
      case _KycGate.verify:
        banner = ColiTripBanner.warning(
          s.tripKycRequiredMessage,
          title: s.tripKycRequiredTitle,
        );
      case _KycGate.pending:
        banner = ColiTripBanner.info(
          s.tripKycPendingMessage,
          title: s.tripKycPendingTitle,
        );
      case _KycGate.rejected:
        banner = ColiTripBanner.warning(
          s.tripKycRejectedMessage,
          title: s.tripKycRejectedTitle,
        );
    }
    return Padding(
      padding: const EdgeInsets.only(bottom: ColiTripSpacing.s24),
      child: banner,
    );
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

/// Barre d'action bas d'écran (surface app, filet supérieur, SafeArea).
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
  final VoidCallback? onPressed;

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

/// Champ « date » (surface secondaire, ouvre un sélecteur au tap).
class _DateField extends StatelessWidget {
  const _DateField(
      {required this.label, required this.value, required this.onTap});

  final String label;
  final String value;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      label: '$label : $value',
      child: InkWell(
        onTap: onTap,
        borderRadius: ColiTripRadius.mdAll,
        child: InputDecorator(
          decoration: InputDecoration(
            labelText: label,
            suffixIcon: const Icon(LucideIcons.calendar,
                size: ColiTripIconSizes.inline),
          ),
          child: Text(value, style: ColiTripTypography.bodyLarge),
        ),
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
            child: Text(value.isEmpty ? '—' : value,
                style: ColiTripTypography.labelLarge),
          ),
        ],
      ),
    );
  }
}
