import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/widgets/button_spinner.dart';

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
      // Session authentifiée : le routeur redirige vers l'accueil.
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
      appBar: AppBar(title: Text(s.createAccount)),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            Text(
              s.registerTitle,
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w800,
                color: ColiGoTheme.textStrong,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              s.registerSubtitle,
              style: const TextStyle(
                color: ColiGoTheme.textMuted,
                fontSize: 14,
                height: 1.4,
              ),
            ),
            const SizedBox(height: 20),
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
              decoration: InputDecoration(labelText: s.email),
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
              ),
              // Facultatif : aucune validation bloquante.
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _password,
              enabled: !_loading,
              obscureText: true,
              textInputAction: TextInputAction.next,
              decoration: InputDecoration(labelText: s.password),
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
              decoration: InputDecoration(labelText: s.confirmPassword),
              validator: (v) {
                if ((v ?? '').isEmpty) return s.fieldRequired;
                if (v != _password.text) return s.passwordsMismatch;
                return null;
              },
            ),
            const SizedBox(height: 24),
            FilledButton(
              onPressed: _loading ? null : _submit,
              child: _loading
                  ? ButtonSpinner(label: s.creatingAccount)
                  : Text(s.createAccount),
            ),
            const SizedBox(height: 12),
            TextButton(
              onPressed: _loading ? null : () => context.go('/login'),
              child: Text(s.alreadyMember),
            ),
          ],
        ),
      ),
    );
  }

  String? _required(String? v) =>
      (v ?? '').trim().isEmpty ? AppStrings.of(context).fieldRequired : null;
}
