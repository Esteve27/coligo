import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/format/formatters.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/models/message.dart';
import '../../shared/widgets/state_views.dart';

/// Conversation d'une réservation — lecture **et** écriture.
/// `GET /messaging/bookings/:id/messages` (marque lu serveur) +
/// `POST /messaging/bookings/:id/messages`.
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
      _showError(e.message);
    } catch (_) {
      _showError(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      if (mounted) setState(() => _sending = false);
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
      appBar: AppBar(title: Text(widget.title ?? s.conversation)),
      body: Column(
        children: [
          Expanded(
            child: async.when(
              loading: () => const LoadingView(),
              error: (_, __) => ErrorStateView(
                message: s.loadError,
                onRetry: () => ref
                    .invalidate(conversationMessagesProvider(widget.bookingId)),
              ),
              data: (messages) {
                if (messages.isEmpty) {
                  return Center(
                    child: Padding(
                      padding: const EdgeInsets.all(28),
                      child: Text(
                        s.noMessagesYet,
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                            color: ColiGoTheme.textMuted, fontSize: 14),
                      ),
                    ),
                  );
                }
                _scrollToBottom();
                return ListView.builder(
                  controller: _scroll,
                  padding: const EdgeInsets.all(16),
                  itemCount: messages.length,
                  itemBuilder: (_, i) =>
                      _Bubble(message: messages[i], mine: messages[i].isMine(myId)),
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
    final bg = mine ? ColiGoTheme.primary : ColiGoTheme.surface;
    final fg = mine ? Colors.white : ColiGoTheme.textStrong;

    return Align(
      alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        constraints: BoxConstraints(
          maxWidth: MediaQuery.of(context).size.width * 0.75,
        ),
        decoration: BoxDecoration(
          color: bg,
          borderRadius: BorderRadius.circular(16),
          border: mine ? null : Border.all(color: ColiGoTheme.border),
        ),
        child: Column(
          crossAxisAlignment:
              mine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            Text(
              message.content ?? '',
              style: TextStyle(color: fg, fontSize: 14, height: 1.3),
            ),
            const SizedBox(height: 4),
            Text(
              Fmt.date(message.createdAt, locale),
              style: TextStyle(
                color: mine ? Colors.white70 : ColiGoTheme.textMuted,
                fontSize: 10,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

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
    return SafeArea(
      top: false,
      child: Container(
        padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
        decoration: const BoxDecoration(
          color: ColiGoTheme.surface,
          border: Border(top: BorderSide(color: ColiGoTheme.border)),
        ),
        child: Row(
          children: [
            Expanded(
              child: TextField(
                controller: controller,
                minLines: 1,
                maxLines: 4,
                textInputAction: TextInputAction.send,
                onSubmitted: (_) => onSend(),
                decoration: InputDecoration(
                  hintText: hint,
                  isDense: true,
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                ),
              ),
            ),
            const SizedBox(width: 8),
            sending
                ? const Padding(
                    padding: EdgeInsets.all(10),
                    child: SizedBox(
                      width: 22,
                      height: 22,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : IconButton.filled(
                    onPressed: onSend,
                    icon: const Icon(Icons.send_rounded),
                  ),
          ],
        ),
      ),
    );
  }
}
