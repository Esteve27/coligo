import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Inscription mobile — **compte unique** : jamais de choix « expéditeur /
/// voyageur ». Appel API réel vers `POST /auth/register`. L'API renvoie un
/// token → l'utilisateur est connecté automatiquement en cas de succès.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _firstName = TextEditingController();
  final _lastName = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _loading = false;

  @override
  void dispose() {
    _firstName.dispose();
    _lastName.dispose();
    _email.dispose();
    _phone.dispose();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    try {
      await ref.read(sessionProvider.notifier).register(
            firstName: _firstName.text.trim(),
            lastName: _lastName.text.trim(),
            email: _email.text.trim(),
            phone: _phone.text.trim(),
            password: _password.text,
          );
      if (mounted) context.go('/');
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
      body: Form(
        key: _formKey,
        child: ListView(
          padding: EdgeInsets.zero,
          children: [
            ColigoAuthHeader(
              icon: LucideIcons.userPlus,
              title: s.registerTitle,
              subtitle: s.registerSubtitle,
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 22, 20, 24),
              child: Column(
                children: [
                  ColigoSectionCard(
                    child: Column(
                      children: [
                        TextFormField(
                          controller: _firstName,
                          enabled: !_loading,
                          textInputAction: TextInputAction.next,
                          textCapitalization: TextCapitalization.words,
                          decoration: InputDecoration(labelText: s.firstName),
                          validator: _required,
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _lastName,
                          enabled: !_loading,
                          textInputAction: TextInputAction.next,
                          textCapitalization: TextCapitalization.words,
                          decoration: InputDecoration(labelText: s.lastName),
                          validator: _required,
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _email,
                          enabled: !_loading,
                          keyboardType: TextInputType.emailAddress,
                          autocorrect: false,
                          textInputAction: TextInputAction.next,
                          decoration: InputDecoration(
                            labelText: s.email,
                            prefixIcon: const Icon(LucideIcons.mail, size: 19),
                          ),
                          validator: (v) {
                            final value = (v ?? '').trim();
                            if (value.isEmpty) return s.fieldRequired;
                            if (!value.contains('@') || !value.contains('.')) {
                              return s.invalidEmail;
                            }
                            return null;
                          },
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _phone,
                          enabled: !_loading,
                          keyboardType: TextInputType.phone,
                          textInputAction: TextInputAction.next,
                          decoration: InputDecoration(
                            labelText: '${s.phone} (${s.optional})',
                            prefixIcon: const Icon(LucideIcons.phone, size: 19),
                          ),
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _password,
                          enabled: !_loading,
                          obscureText: true,
                          textInputAction: TextInputAction.next,
                          decoration: InputDecoration(
                            labelText: s.password,
                            prefixIcon: const Icon(LucideIcons.lock, size: 19),
                          ),
                          validator: (v) {
                            if ((v ?? '').isEmpty) return s.fieldRequired;
                            if ((v ?? '').length < 8) return s.passwordTooShort;
                            return null;
                          },
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _confirm,
                          enabled: !_loading,
                          obscureText: true,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _loading ? null : _submit(),
                          decoration:
                              InputDecoration(labelText: s.confirmPassword),
                          validator: (v) {
                            if ((v ?? '').isEmpty) return s.fieldRequired;
                            if (v != _password.text) return s.passwordsMismatch;
                            return null;
                          },
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  ColigoPrimaryButton(
                    label: s.createAccount,
                    loading: _loading,
                    loadingLabel: s.creatingAccount,
                    onPressed: _submit,
                  ),
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: _loading ? null : () => context.go('/login'),
                    child: Text(s.alreadyMember),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  String? _required(String? v) =>
      (v ?? '').trim().isEmpty ? AppStrings.of(context).fieldRequired : null;
}
