import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../app/theme.dart';
import '../../core/network/api_exception.dart';
import '../../shared/i18n/app_strings.dart';
import '../../shared/ui/coligo_ui.dart';
import 'kyc_models.dart';

/// Taille max acceptée par le backend (8 Mo). Contrôle côté client = confort ;
/// le backend rejette de toute façon (défense en profondeur).
const int _kMaxFileBytes = 8 * 1024 * 1024;

/// Écran de **soumission KYC native** : type de document, recto (requis), verso
/// (optionnel), selfie avec pièce (requis), infos optionnelles, puis upload
/// multipart + submit. Aucun chemin de fichier n'est affiché ; les octets ne
/// sont pas conservés après l'envoi.
class KycSubmitScreen extends ConsumerStatefulWidget {
  const KycSubmitScreen({super.key});

  @override
  ConsumerState<KycSubmitScreen> createState() => _KycSubmitScreenState();
}

class _KycSubmitScreenState extends ConsumerState<KycSubmitScreen> {
  KycDocumentType _docType = KycDocumentType.passport;
  Uint8List? _front;
  Uint8List? _back;
  Uint8List? _selfie;

  final _docNumber = TextEditingController();
  final _docCountry = TextEditingController();
  DateTime? _expiration;

  bool _submitting = false;
  String? _progress;

  @override
  void dispose() {
    _docNumber.dispose();
    _docCountry.dispose();
    super.dispose();
  }

  String _docTypeLabel(AppStrings s, KycDocumentType t) {
    switch (t) {
      case KycDocumentType.passport:
        return s.tr('Passeport', 'Passport');
      case KycDocumentType.nationalId:
        return s.tr('Carte d’identité', 'National ID');
      case KycDocumentType.driverLicense:
        return s.tr('Permis de conduire', 'Driver license');
      case KycDocumentType.residencePermit:
        return s.tr('Titre de séjour', 'Residence permit');
    }
  }

  Future<void> _pick(ImageSource source, void Function(Uint8List) assign) async {
    final s = AppStrings.of(context);
    try {
      final picker = ImagePicker();
      final picked = await picker.pickImage(
        source: source,
        imageQuality: 85,
        maxWidth: 2200,
      );
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      if (bytes.length > _kMaxFileBytes) {
        _snack(s.tr('Image trop volumineuse (8 Mo maximum).',
            'Image too large (8 MB maximum).'));
        return;
      }
      if (!mounted) return;
      setState(() => assign(bytes));
    } catch (_) {
      _snack(s.tr('Impossible d’ouvrir l’image.', 'Could not open the image.'));
    }
  }

  Future<void> _pickExpiration() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _expiration ?? now,
      firstDate: DateTime(now.year - 20),
      lastDate: DateTime(now.year + 20),
    );
    if (picked != null) setState(() => _expiration = picked);
  }

  Future<void> _submit() async {
    final s = AppStrings.of(context);
    if (_front == null) {
      _snack(s.tr('Ajoutez le recto de votre document.',
          'Add the front of your document.'));
      return;
    }
    if (_selfie == null) {
      _snack(s.tr('Ajoutez la photo de vous avec votre document.',
          'Add the photo of you holding your document.'));
      return;
    }

    FocusScope.of(context).unfocus();
    setState(() {
      _submitting = true;
      _progress = s.tr('Envoi du recto…', 'Uploading front…');
    });

    final svc = ref.read(kycServiceProvider);
    try {
      final front = await svc.uploadFile(
        kind: KycFileKind.documentFront,
        bytes: _front!,
        filename: 'document_front.jpg',
      );

      String? backId;
      if (_back != null) {
        setState(() => _progress = s.tr('Envoi du verso…', 'Uploading back…'));
        backId = (await svc.uploadFile(
          kind: KycFileKind.documentBack,
          bytes: _back!,
          filename: 'document_back.jpg',
        ))
            .fileId;
      }

      setState(() => _progress = s.tr('Envoi de la photo…', 'Uploading photo…'));
      final selfie = await svc.uploadFile(
        kind: KycFileKind.selfieWithDocument,
        bytes: _selfie!,
        filename: 'selfie.jpg',
      );

      setState(() => _progress = s.tr('Finalisation…', 'Finalizing…'));
      await svc.submit(SubmitKycRequest(
        documentType: _docType,
        documentFrontFileId: front.fileId,
        documentBackFileId: backId,
        selfieWithDocumentFileId: selfie.fileId,
        documentNumber: _docNumber.text,
        documentCountry: _docCountry.text,
        documentExpirationDate:
            _expiration != null ? DateFormat('yyyy-MM-dd').format(_expiration!) : null,
      ));

      ref.invalidate(kycStatusProvider);
      if (!mounted) return;
      // On ne conserve pas les octets sensibles après l'envoi.
      setState(() {
        _front = null;
        _back = null;
        _selfie = null;
      });
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(
          content: Text(s.tr(
              'Vérification envoyée. Elle sera examinée par l’équipe ColiTrip.',
              'Verification submitted. It will be reviewed by the ColiTrip team.')),
          backgroundColor: ColiGoTheme.success,
        ));
      context.pop();
    } on ApiException catch (e) {
      _snack(e.message);
    } catch (_) {
      _snack(s.tr('Une erreur est survenue.', 'Something went wrong.'));
    } finally {
      if (mounted) {
        setState(() {
          _submitting = false;
          _progress = null;
        });
      }
    }
  }

  void _snack(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;

    return Scaffold(
      body: Column(
        children: [
          ColigoPremiumHeader(
            title: s.verifyIdentity,
            subtitle: s.tr('Soumettez vos documents.', 'Submit your documents.'),
          ),
          Expanded(
            child: AbsorbPointer(
              absorbing: _submitting,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 18, 16, 28),
                children: [
                  ColigoInfoBanner(
                    text: s.tr(
                      'Vos documents restent confidentiels et ne sont visibles que par l’équipe de vérification ColiTrip.',
                      'Your documents stay confidential and visible only to the ColiTrip verification team.',
                    ),
                  ),
                  const SizedBox(height: 14),
                  ColigoSectionCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ColigoFieldSectionLabel(
                            s.tr('Type de document', 'Document type')),
                        const SizedBox(height: 12),
                        DropdownButtonFormField<KycDocumentType>(
                          initialValue: _docType,
                          isExpanded: true,
                          decoration: const InputDecoration(),
                          items: KycDocumentType.values
                              .map((t) => DropdownMenuItem(
                                  value: t, child: Text(_docTypeLabel(s, t))))
                              .toList(),
                          onChanged: (v) =>
                              setState(() => _docType = v ?? _docType),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                  _FilePickField(
                    label: s.tr('Recto du document', 'Document front'),
                    required: true,
                    bytes: _front,
                    onGallery: () =>
                        _pick(ImageSource.gallery, (b) => _front = b),
                    onCamera: () => _pick(ImageSource.camera, (b) => _front = b),
                    onClear: () => setState(() => _front = null),
                  ),
                  const SizedBox(height: 12),
                  _FilePickField(
                    label: s.tr('Verso du document', 'Document back'),
                    required: false,
                    bytes: _back,
                    onGallery: () => _pick(ImageSource.gallery, (b) => _back = b),
                    onCamera: () => _pick(ImageSource.camera, (b) => _back = b),
                    onClear: () => setState(() => _back = null),
                  ),
                  const SizedBox(height: 12),
                  _FilePickField(
                    label:
                        s.tr('Photo de vous avec la pièce', 'Photo of you with the ID'),
                    hint: s.tr(
                        'Votre visage et le document doivent être nets et lisibles.',
                        'Your face and the document must be sharp and readable.'),
                    required: true,
                    bytes: _selfie,
                    onGallery: () =>
                        _pick(ImageSource.gallery, (b) => _selfie = b),
                    onCamera: () => _pick(ImageSource.camera, (b) => _selfie = b),
                    onClear: () => setState(() => _selfie = null),
                  ),
                  const SizedBox(height: 12),
                  ColigoSectionCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        ColigoFieldSectionLabel(s.tr(
                            'Informations (facultatif)', 'Details (optional)')),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _docNumber,
                          decoration: InputDecoration(
                            labelText: s.tr('Numéro du document', 'Document number'),
                          ),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _docCountry,
                          textCapitalization: TextCapitalization.words,
                          decoration: InputDecoration(
                            labelText:
                                s.tr('Pays d’émission', 'Issuing country'),
                          ),
                        ),
                        const SizedBox(height: 14),
                        InkWell(
                          onTap: _pickExpiration,
                          borderRadius: BorderRadius.circular(12),
                          child: InputDecorator(
                            decoration: InputDecoration(
                              labelText: s.tr(
                                  'Date d’expiration', 'Expiration date'),
                              suffixIcon:
                                  const Icon(LucideIcons.calendar, size: 18),
                            ),
                            child: Text(
                              _expiration != null
                                  ? DateFormat.yMMMd(locale).format(_expiration!)
                                  : s.tr('Non renseignée', 'Not provided'),
                              style: TextStyle(
                                color: _expiration != null
                                    ? ColiGoTheme.textStrong
                                    : ColiGoTheme.textMuted,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 20),
                  ColigoPrimaryButton(
                    label: s.tr(
                        'Soumettre ma vérification', 'Submit my verification'),
                    icon: LucideIcons.shieldCheck,
                    loading: _submitting,
                    loadingLabel: _progress,
                    onPressed: _submit,
                  ),
                  if (_progress != null) ...[
                    const SizedBox(height: 10),
                    Center(
                      child: Text(
                        _progress!,
                        style: const TextStyle(
                            color: ColiGoTheme.textMuted, fontSize: 12.5),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Champ de sélection d'un fichier image (galerie / photo) avec aperçu.
/// N'affiche **jamais** le chemin local ; seulement une vignette + « Remplacer ».
class _FilePickField extends StatelessWidget {
  const _FilePickField({
    required this.label,
    required this.required,
    required this.bytes,
    required this.onGallery,
    required this.onCamera,
    required this.onClear,
    this.hint,
  });

  final String label;
  final bool required;
  final Uint8List? bytes;
  final String? hint;
  final VoidCallback onGallery;
  final VoidCallback onCamera;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final hasFile = bytes != null;
    return ColigoSectionCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  required ? '$label *' : label,
                  style: const TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 14,
                    color: ColiGoTheme.textStrong,
                  ),
                ),
              ),
              if (hasFile)
                const Icon(LucideIcons.circleCheck,
                    size: 18, color: ColiGoTheme.success),
            ],
          ),
          if (hint != null) ...[
            const SizedBox(height: 4),
            Text(
              hint!,
              style: const TextStyle(
                  color: ColiGoTheme.textMuted, fontSize: 12.5, height: 1.35),
            ),
          ],
          const SizedBox(height: 12),
          if (hasFile) ...[
            ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: Image.memory(
                bytes!,
                height: 150,
                width: double.infinity,
                fit: BoxFit.cover,
              ),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onGallery,
                    icon: const Icon(LucideIcons.repeat, size: 16),
                    label: Text(s.tr('Remplacer', 'Replace')),
                  ),
                ),
                const SizedBox(width: 10),
                IconButton(
                  onPressed: onClear,
                  tooltip: s.tr('Retirer', 'Remove'),
                  icon: const Icon(LucideIcons.trash2,
                      size: 18, color: ColiGoTheme.danger),
                ),
              ],
            ),
          ] else
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onGallery,
                    icon: const Icon(LucideIcons.image, size: 16),
                    label: Text(s.tr('Galerie', 'Gallery')),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onCamera,
                    icon: const Icon(LucideIcons.camera, size: 16),
                    label: Text(s.tr('Photo', 'Camera')),
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }
}
