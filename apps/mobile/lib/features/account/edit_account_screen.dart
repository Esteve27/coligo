import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';

/// Modifier mes informations (PHASE 91-G) — refonte « Ligne claire ». Séparé du
/// KYC. Champs éditables : prénom, nom, téléphone, pays, ville. Email en lecture
/// seule. **Payload, validations et appel `PATCH /users/:id` inchangés.**
class EditAccountScreen extends ConsumerStatefulWidget {
  const EditAccountScreen({super.key});

  @override
  ConsumerState<EditAccountScreen> createState() => _EditAccountScreenState();
}

class _EditAccountScreenState extends ConsumerState<EditAccountScreen> {
  late final TextEditingController _firstName;
  late final TextEditingController _lastName;
  late final TextEditingController _phone;
  late final TextEditingController _country;
  late final TextEditingController _city;

  late final String _iFirst, _iLast, _iPhone, _iCountry, _iCity;
  bool _loading = false;
  String? _firstErr, _lastErr;

  @override
  void initState() {
    super.initState();
    final user = ref.read(sessionProvider).user;
    _iFirst = user?.firstName ?? '';
    _iLast = user?.lastName ?? '';
    _iPhone = user?.phone ?? '';
    _iCountry = user?.country ?? '';
    _iCity = user?.city ?? '';
    _firstName = TextEditingController(text: _iFirst);
    _lastName = TextEditingController(text: _iLast);
    _phone = TextEditingController(text: _iPhone);
    _country = TextEditingController(text: _iCountry);
    _city = TextEditingController(text: _iCity);
  }

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    _phone.dispose();
    _country.dispose();
    _city.dispose();
    super.dispose();
  }

  bool get _isDirty =>
      _firstName.text.trim() != _iFirst ||
      _lastName.text.trim() != _iLast ||
      _phone.text.trim() != _iPhone ||
      _country.text.trim() != _iCountry ||
      _city.text.trim() != _iCity;

  Future<void> _submit() async {
    if (_loading) return;
    final s = AppStrings.of(context);
    final firstErr = _firstName.text.trim().isEmpty ? s.fieldRequired : null;
    final lastErr = _lastName.text.trim().isEmpty ? s.fieldRequired : null;
    setState(() {
      _firstErr = firstErr;
      _lastErr = lastErr;
    });
    if (firstErr != null || lastErr != null) return;

    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    try {
      await ref.read(sessionProvider.notifier).updateUser(
            firstName: _firstName.text.trim(),
            lastName: _lastName.text.trim(),
            phone: _phone.text.trim(),
            country: _country.text.trim(),
            city: _city.text.trim(),
          );
      if (!mounted) return;
      showColiTripSnack(context, s.profileUpdated, tone: ColiTripTone.success);
      context.pop();
    } on ApiException catch (e) {
      if (mounted) showColiTripSnack(context, e.message, tone: ColiTripTone.danger);
    } catch (_) {
      if (mounted) {
        showColiTripSnack(context,
            s.tr('Une erreur est survenue.', 'Something went wrong.'),
            tone: ColiTripTone.danger);
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _handleBack() async {
    if (_loading) return;
    if (!_isDirty) {
      if (context.canPop()) context.pop();
      return;
    }
    final s = AppStrings.of(context);
    final leave = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(s.abandonTitle),
        content: Text(s.abandonMessage),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: Text(s.abandonCancel)),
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

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final user = ref.watch(sessionProvider).user;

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
                title: s.editInfo,
                subtitle: s.tr('Mettez à jour votre profil.', 'Update your profile.'),
                onBack: _handleBack,
              ),
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(
                    ColiTripSpacing.screenHMargin,
                    ColiTripSpacing.s8,
                    ColiTripSpacing.screenHMargin,
                    ColiTripSpacing.s24,
                  ),
                  children: [
                    ColiTripTextField(
                      controller: _firstName,
                      label: s.firstName,
                      enabled: !_loading,
                      errorText: _firstErr,
                      textInputAction: TextInputAction.next,
                      onChanged: (_) => setState(() => _firstErr = null),
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                      controller: _lastName,
                      label: s.lastName,
                      enabled: !_loading,
                      errorText: _lastErr,
                      textInputAction: TextInputAction.next,
                      onChanged: (_) => setState(() => _lastErr = null),
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                      controller: _phone,
                      label: '${s.phone} (${s.optional})',
                      enabled: !_loading,
                      keyboardType: TextInputType.phone,
                      textInputAction: TextInputAction.next,
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                      controller: _country,
                      label: '${s.country} (${s.optional})',
                      enabled: !_loading,
                      textInputAction: TextInputAction.next,
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                      controller: _city,
                      label: '${s.city} (${s.optional})',
                      enabled: !_loading,
                      textInputAction: TextInputAction.done,
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                      controller: TextEditingController(text: user?.email ?? ''),
                      label: s.emailReadOnly,
                      enabled: false,
                    ),
                    const SizedBox(height: ColiTripSpacing.s24),
                    ColiTripPrimaryButton(
                      label: s.save,
                      loading: _loading,
                      onPressed: _submit,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
