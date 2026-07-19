import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';

/// Connexion (squelette fonctionnel : démontre le câblage session/API).
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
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
    setState(() => _loading = true);
    try {
      await ref.read(sessionProvider.notifier).login(
            email: _email.text.trim(),
            password: _password.text,
          );
      if (mounted) context.go('/');
    } on ApiException catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.message)));
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    return Scaffold(
      appBar: AppBar(title: Text(s.tr('Connexion', 'Log in'))),
      body: ListView(
        padding: const EdgeInsets.all(24),
        children: [
          Text(
            s.tr('Votre compte ColiGo', 'Your ColiGo account'),
            style: const TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.w800,
              color: ColiGoTheme.textStrong,
            ),
          ),
          const SizedBox(height: 20),
          TextField(
            controller: _email,
            keyboardType: TextInputType.emailAddress,
            decoration: const InputDecoration(labelText: 'Email'),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _password,
            obscureText: true,
            decoration: InputDecoration(
              labelText: s.tr('Mot de passe', 'Password'),
            ),
          ),
          const SizedBox(height: 24),
          FilledButton(
            onPressed: _loading ? null : _submit,
            child: Text(
              _loading
                  ? s.tr('Connexion...', 'Logging in...')
                  : s.tr('Se connecter', 'Log in'),
            ),
          ),
          const SizedBox(height: 12),
          TextButton(
            onPressed: () => context.push('/register'),
            child: Text(s.tr('Créer un compte ColiGo', 'Create a ColiGo account')),
          ),
        ],
      ),
    );
  }
}
