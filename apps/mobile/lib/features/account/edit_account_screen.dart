import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Modifier mes informations — **séparé du KYC** (le KYC a son propre écran).
/// Champs éditables : prénom, nom, téléphone, pays, ville. Email en lecture
/// seule (silencieusement ignoré par le backend pour un non-admin).
/// Appel API réel : `PATCH /users/:id`.
class EditAccountScreen extends ConsumerStatefulWidget {
  const EditAccountScreen({super.key});

  @override
  ConsumerState<EditAccountScreen> createState() => _EditAccountScreenState();
}

class _EditAccountScreenState extends ConsumerState<EditAccountScreen> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _firstName;
  late final TextEditingController _lastName;
  late final TextEditingController _phone;
  late final TextEditingController _country;
  late final TextEditingController _city;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    final user = ref.read(sessionProvider).user;
    _firstName = TextEditingController(text: user?.firstName ?? '');
    _lastName = TextEditingController(text: user?.lastName ?? '');
    _phone = TextEditingController(text: user?.phone ?? '');
    _country = TextEditingController(text: user?.country ?? '');
    _city = TextEditingController(text: user?.city ?? '');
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

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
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
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.profileUpdated),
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
    final user = ref.watch(sessionProvider).user;

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.editInfo,
            subtitle: s.tr('Mettez à jour votre profil.', 'Update your profile.'),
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
            TextFormField(
              controller: _firstName,
              enabled: !_loading,
              textInputAction: TextInputAction.next,
              textCapitalization: TextCapitalization.words,
              decoration: InputDecoration(labelText: s.firstName),
              validator: (v) =>
                  (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _lastName,
              enabled: !_loading,
              textInputAction: TextInputAction.next,
              textCapitalization: TextCapitalization.words,
              decoration: InputDecoration(labelText: s.lastName),
              validator: (v) =>
                  (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _phone,
              enabled: !_loading,
              keyboardType: TextInputType.phone,
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(
                labelText: '${s.phone} (${s.optional})',
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _country,
              enabled: !_loading,
              textInputAction: TextInputAction.next,
              textCapitalization: TextCapitalization.words,
              decoration: InputDecoration(
                labelText: '${s.country} (${s.optional})',
              ),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _city,
              enabled: !_loading,
              textInputAction: TextInputAction.done,
              textCapitalization: TextCapitalization.words,
              decoration: InputDecoration(
                labelText: '${s.city} (${s.optional})',
              ),
            ),
            const SizedBox(height: 14),
            // Email en lecture seule : le backend ne le modifie pas ici.
            TextFormField(
              initialValue: user?.email ?? '',
              enabled: false,
              decoration: InputDecoration(labelText: s.emailReadOnly),
            ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ColigoPrimaryButton(
              label: s.save,
              loading: _loading,
              loadingLabel: s.saving,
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
