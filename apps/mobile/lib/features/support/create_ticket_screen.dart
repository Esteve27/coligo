import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/support_ticket.dart';
import '../../shared/ui/coligo_ui.dart';

/// Création d'un ticket de support — `POST /support-tickets`.
class CreateTicketScreen extends ConsumerStatefulWidget {
  const CreateTicketScreen({super.key});

  @override
  ConsumerState<CreateTicketScreen> createState() => _CreateTicketScreenState();
}

const _categories = <String>[
  'booking',
  'payment',
  'dispute',
  'parcel',
  'trip',
  'account',
  'technical',
  'other',
];

const _priorities = <String>['low', 'normal', 'high', 'urgent'];

class _CreateTicketScreenState extends ConsumerState<CreateTicketScreen> {
  final _formKey = GlobalKey<FormState>();
  final _subject = TextEditingController();
  final _description = TextEditingController();
  String _category = 'account';
  String _priority = 'normal';
  bool _loading = false;

  @override
  void dispose() {
    _subject.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (!_formKey.currentState!.validate()) return;
    FocusScope.of(context).unfocus();
    setState(() => _loading = true);
    try {
      await ref.read(supportServiceProvider).create(
            CreateSupportTicketRequest(
              category: _category,
              subject: _subject.text.trim(),
              description: _description.text.trim(),
              priority: _priority,
            ),
          );
      ref.invalidate(myTicketsProvider);
      if (!mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.ticketCreated),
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
            title: s.newTicket,
            subtitle: s.tr('Décrivez votre demande.', 'Describe your request.'),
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
            DropdownButtonFormField<String>(
              initialValue: _category,
              isExpanded: true,
              decoration: InputDecoration(labelText: s.category),
              items: _categories
                  .map((c) => DropdownMenuItem(
                      value: c, child: Text(s.supportCategoryLabel(c))))
                  .toList(),
              onChanged:
                  _loading ? null : (v) => setState(() => _category = v ?? _category),
            ),
            const SizedBox(height: 14),
            DropdownButtonFormField<String>(
              initialValue: _priority,
              isExpanded: true,
              decoration: InputDecoration(labelText: s.priority),
              items: _priorities
                  .map((p) => DropdownMenuItem(
                      value: p, child: Text(s.supportPriorityLabel(p))))
                  .toList(),
              onChanged:
                  _loading ? null : (v) => setState(() => _priority = v ?? _priority),
            ),
            const SizedBox(height: 14),
            TextFormField(
              controller: _subject,
              enabled: !_loading,
              maxLength: 180,
              decoration: InputDecoration(labelText: s.subject),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
            const SizedBox(height: 6),
            TextFormField(
              controller: _description,
              enabled: !_loading,
              maxLines: 5,
              maxLength: 4000,
              decoration: InputDecoration(labelText: s.supportMessage),
              validator: (v) => (v ?? '').trim().isEmpty ? s.fieldRequired : null,
            ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ColigoPrimaryButton(
              label: s.sendTicket,
              loading: _loading,
              loadingLabel: s.tr('Envoi...', 'Sending...'),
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
