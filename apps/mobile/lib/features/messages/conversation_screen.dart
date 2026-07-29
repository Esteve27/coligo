import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/message.dart';

/// Conversation d'une réservation (PHASE 91-G) — lecture **et** écriture.
/// `GET /messaging/bookings/:id/messages` + `POST .../messages`. Logique,
/// provider, ordre chronologique et anti double-envoi **inchangés**.
class ConversationScreen extends ConsumerStatefulWidget {
  const ConversationScreen({super.key, required this.bookingId, this.title});

  final String bookingId;
  final String? title;

  @override
  ConsumerState<ConversationScreen> createState() => _ConversationScreenState();
}

class _ConversationScreenState extends ConsumerState<ConversationScreen> {
  final _input = TextEditingController();
  final _scroll = ScrollController();
  bool _sending = false;

  @override
  void dispose() {
    _input.dispose();
    _scroll.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _input.text.trim();
    if (text.isEmpty || _sending) return;
    final s = AppStrings.of(context);
    setState(() => _sending = true);
    try {
      await ref
          .read(messageServiceProvider)
          .send(bookingId: widget.bookingId, content: text);
      _input.clear();
      ref.invalidate(conversationMessagesProvider(widget.bookingId));
      ref.invalidate(conversationsProvider);
    } on ApiException catch (e) {
      if (mounted) showColiTripSnack(context, e.message, tone: ColiTripTone.danger);
    } catch (_) {
      if (mounted) {
        showColiTripSnack(context,
            s.tr('Une erreur est survenue.', 'Something went wrong.'),
            tone: ColiTripTone.danger);
      }
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  void _scrollToBottom() {
    if (!_scroll.hasClients) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_scroll.hasClients) {
        _scroll.jumpTo(_scroll.position.maxScrollExtent);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final myId = ref.watch(sessionProvider).user?.id;
    final async = ref.watch(conversationMessagesProvider(widget.bookingId));

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: widget.title ?? s.conversation,
              subtitle: s.tr('Échange lié à la réservation', 'Booking conversation'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: async.when(
                loading: () => const ColiTripLoader(),
                error: (_, __) => ColiTripErrorState(
                  title: s.loadError,
                  onRetry: () => ref
                      .invalidate(conversationMessagesProvider(widget.bookingId)),
                  retryLabel: s.retry,
                ),
                data: (messages) {
                  if (messages.isEmpty) {
                    return Center(
                      child: Padding(
                        padding: const EdgeInsets.all(ColiTripSpacing.s32),
                        child: Text(s.noMessagesYet,
                            textAlign: TextAlign.center,
                            style: ColiTripTypography.bodyMedium),
                      ),
                    );
                  }
                  _scrollToBottom();
                  return ListView.builder(
                    controller: _scroll,
                    padding: const EdgeInsets.all(ColiTripSpacing.s16),
                    itemCount: messages.length,
                    itemBuilder: (_, i) => _Bubble(
                        message: messages[i], mine: messages[i].isMine(myId)),
                  );
                },
              ),
            ),
            _Composer(
              controller: _input,
              sending: _sending,
              hint: s.messageHint,
              onSend: _send,
            ),
          ],
        ),
      ),
    );
  }
}

class _Bubble extends StatelessWidget {
  const _Bubble({required this.message, required this.mine});

  final Message message;
  final bool mine;

  @override
  Widget build(BuildContext context) {
    final locale = Localizations.localeOf(context).languageCode;
    final bg = mine ? ColiTripColors.brandPrimary : ColiTripColors.surfacePrimary;
    final fg = mine ? ColiTripColors.inkInverse : ColiTripColors.inkPrimary;
    final timeColor =
        mine ? ColiTripColors.inkInverse : ColiTripColors.inkTertiary;

    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: ColiTripSpacing.s12),
        padding: const EdgeInsets.symmetric(
            horizontal: ColiTripSpacing.s16, vertical: ColiTripSpacing.s12),
        constraints:
            BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * 0.75),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: ColiTripRadius.lgAll,
          border:
              mine ? null : const Border.fromBorderSide(ColiTripBorders.subtle),
        ),
        child: Column(
          crossAxisAlignment:
              mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            Text(message.content ?? '',
                style: ColiTripTypography.bodyLarge.copyWith(color: fg)),
            const SizedBox(height: 4),
            Text(Fmt.date(message.createdAt, locale),
                style: ColiTripTypography.caption.copyWith(
                    color: mine
                        ? timeColor.withValues(alpha: 0.8)
                        : timeColor)),
          ],
        ),
      ),
    );
  }
}

/// Champ d'envoi fixe (SafeArea, filet supérieur).
class _Composer extends StatelessWidget {
  const _Composer({
    required this.controller,
    required this.sending,
    required this.hint,
    required this.onSend,
  });

  final TextEditingController controller;
  final bool sending;
  final String hint;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        color: ColiTripColors.surfacePrimary,
        border: Border(top: ColiTripBorders.subtle),
      ),
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(ColiTripSpacing.s12,
              ColiTripSpacing.s8, ColiTripSpacing.s12, ColiTripSpacing.s8),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: TextField(
                  controller: controller,
                  minLines: 1,
                  maxLines: 4,
                  textInputAction: TextInputAction.send,
                  onSubmitted: (_) => onSend(),
                  style: ColiTripTypography.bodyLarge,
                  decoration: InputDecoration(hintText: hint, isDense: true),
                ),
              ),
              const SizedBox(width: ColiTripSpacing.s8),
              SizedBox(
                width: ColiTripControlSizes.touchMin,
                height: ColiTripControlSizes.touchMin,
                child: sending
                    ? const Padding(
                        padding: EdgeInsets.all(ColiTripSpacing.s12),
                        child: SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(strokeWidth: 2.2),
                        ),
                      )
                    : IconButton.filled(
                        onPressed: onSend,
                        icon: const Icon(LucideIcons.send, size: 18),
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
