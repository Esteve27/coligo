import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/support_ticket.dart';

/// Création d'un ticket de support (PHASE 91-G) — `POST /support-tickets`.
/// Champs, catégories, validations, payload et service **inchangés**.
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

  bool get _isDirty =>
      _subject.text.trim().isNotEmpty || _description.text.trim().isNotEmpty;

  Future<void> _submit() async {
    if (_loading) return;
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
      showColiTripSnack(context, s.ticketCreated, tone: ColiTripTone.success);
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
                title: s.newTicket,
                subtitle: s.tr('Décrivez votre demande.', 'Describe your request.'),
                onBack: _handleBack,
              ),
              Expanded(
                child: Form(
                  key: _formKey,
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(
                      ColiTripSpacing.screenHMargin,
                      ColiTripSpacing.s8,
                      ColiTripSpacing.screenHMargin,
                      ColiTripSpacing.s24,
                    ),
                    children: [
                      DropdownButtonFormField<String>(
                        initialValue: _category,
                        isExpanded: true,
                        decoration: InputDecoration(labelText: s.category),
                        items: _categories
                            .map((c) => DropdownMenuItem(
                                value: c, child: Text(s.supportCategoryLabel(c))))
                            .toList(),
                        onChanged: _loading
                            ? null
                            : (v) => setState(() => _category = v ?? _category),
                      ),
                      const SizedBox(height: ColiTripSpacing.s16),
                      DropdownButtonFormField<String>(
                        initialValue: _priority,
                        isExpanded: true,
                        decoration: InputDecoration(labelText: s.priority),
                        items: _priorities
                            .map((p) => DropdownMenuItem(
                                value: p, child: Text(s.supportPriorityLabel(p))))
                            .toList(),
                        onChanged: _loading
                            ? null
                            : (v) => setState(() => _priority = v ?? _priority),
                      ),
                      const SizedBox(height: ColiTripSpacing.s16),
                      TextFormField(
                        controller: _subject,
                        enabled: !_loading,
                        maxLength: 180,
                        decoration: InputDecoration(labelText: s.subject),
                        validator: (v) =>
                            (v ?? '').trim().isEmpty ? s.fieldRequired : null,
                      ),
                      const SizedBox(height: ColiTripSpacing.s8),
                      TextFormField(
                        controller: _description,
                        enabled: !_loading,
                        maxLines: 5,
                        maxLength: 4000,
                        decoration: InputDecoration(labelText: s.supportMessage),
                        validator: (v) =>
                            (v ?? '').trim().isEmpty ? s.fieldRequired : null,
                      ),
                      const SizedBox(height: ColiTripSpacing.s16),
                      ColiTripPrimaryButton(
                        label: s.sendTicket,
                        loading: _loading,
                        onPressed: _submit,
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
