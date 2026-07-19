import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';

/// Connexion mobile — appel API réel vers `POST /auth/login`.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _loading = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    try {
      await ref.read(sessionProvider.notifier).login(
            email: _email.text.trim(),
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
              title: s.loginTitle,
              subtitle: s.tr('Connectez-vous pour continuer.',
                  'Log in to continue.'),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
              child: Column(
                children: [
                  ColigoSectionCard(
                    child: Column(
                      children: [
                        TextFormField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          autocorrect: false,
                          enabled: !_loading,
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
                          controller: _password,
                          obscureText: true,
                          enabled: !_loading,
                          textInputAction: TextInputAction.done,
                          onFieldSubmitted: (_) => _loading ? null : _submit(),
                          decoration: InputDecoration(
                            labelText: s.password,
                            prefixIcon: const Icon(LucideIcons.lock, size: 19),
                          ),
                          validator: (v) =>
                              (v ?? '').isEmpty ? s.fieldRequired : null,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  ColigoPrimaryButton(
                    label: s.login,
                    loading: _loading,
                    loadingLabel: s.loggingIn,
                    onPressed: _submit,
                  ),
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed:
                        _loading ? null : () => context.push('/register'),
                    child: Text(s.noAccountYet),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
