import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/providers.dart';
import '../../core/network/api_exception.dart';
import '../../shared/design_system/colitrip_design_system.dart';
import '../../shared/i18n/app_strings.dart';
import 'kyc_models.dart';

/// Taille max acceptée par le backend (8 Mo). Contrôle client = confort.
const int _kMaxFileBytes = 8 * 1024 * 1024;

/// Soumission KYC native (PHASE 91-G) — refonte « Ligne claire ». Type de
/// document, recto (requis), verso (optionnel), selfie (requis), infos, puis
/// upload multipart + submit. **Aucun chemin local affiché** ; les octets ne
/// sont pas conservés après l'envoi. Workflow, validations et upload inchangés.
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
      final picked =
          await picker.pickImage(source: source, imageQuality: 85, maxWidth: 2200);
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
          filename: 'document_front.jpg');

      String? backId;
      if (_back != null) {
        setState(() => _progress = s.tr('Envoi du verso…', 'Uploading back…'));
        backId = (await svc.uploadFile(
                kind: KycFileKind.documentBack,
                bytes: _back!,
                filename: 'document_back.jpg'))
            .fileId;
      }

      setState(() => _progress = s.tr('Envoi de la photo…', 'Uploading photo…'));
      final selfie = await svc.uploadFile(
          kind: KycFileKind.selfieWithDocument,
          bytes: _selfie!,
          filename: 'selfie.jpg');

      setState(() => _progress = s.tr('Finalisation…', 'Finalizing…'));
      await svc.submit(SubmitKycRequest(
        documentType: _docType,
        documentFrontFileId: front.fileId,
        documentBackFileId: backId,
        selfieWithDocumentFileId: selfie.fileId,
        documentNumber: _docNumber.text,
        documentCountry: _docCountry.text,
        documentExpirationDate: _expiration != null
            ? DateFormat('yyyy-MM-dd').format(_expiration!)
            : null,
      ));

      ref.invalidate(kycStatusProvider);
      if (!mounted) return;
      setState(() {
        _front = null;
        _back = null;
        _selfie = null;
      });
      showColiTripSnack(
        context,
        s.tr('Vérification envoyée. Elle sera examinée par l’équipe ColiTrip.',
            'Verification submitted. It will be reviewed by the ColiTrip team.'),
        tone: ColiTripTone.success,
      );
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
    showColiTripSnack(context, message, tone: ColiTripTone.danger);
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final locale = Localizations.localeOf(context).languageCode;

    return Scaffold(
      backgroundColor: ColiTripColors.appBackground,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            ColiTripScreenHeader(
              title: s.verifyIdentity,
              subtitle: s.tr('Soumettez vos documents.', 'Submit your documents.'),
              onBack: () => context.pop(),
            ),
            Expanded(
              child: AbsorbPointer(
                absorbing: _submitting,
                child: ListView(
                  padding: const EdgeInsets.fromLTRB(
                    ColiTripSpacing.screenHMargin,
                    ColiTripSpacing.s8,
                    ColiTripSpacing.screenHMargin,
                    ColiTripSpacing.s24,
                  ),
                  children: [
                    ColiTripBanner.info(s.tr(
                      'Vos documents restent confidentiels et ne sont visibles que par l’équipe de vérification ColiTrip.',
                      'Your documents stay confidential and visible only to the ColiTrip verification team.',
                    )),
                    const SizedBox(height: ColiTripSpacing.s20),
                    Text(s.tr('Type de document', 'Document type'),
                        style: ColiTripTypography.labelMedium),
                    const SizedBox(height: ColiTripSpacing.s8),
                    DropdownButtonFormField<KycDocumentType>(
                      initialValue: _docType,
                      isExpanded: true,
                      decoration: const InputDecoration(),
                      items: KycDocumentType.values
                          .map((t) => DropdownMenuItem(
                              value: t, child: Text(_docTypeLabel(s, t))))
                          .toList(),
                      onChanged: (v) => setState(() => _docType = v ?? _docType),
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    _FilePickField(
                      label: s.tr('Recto du document', 'Document front'),
                      required: true,
                      bytes: _front,
                      onGallery: () =>
                          _pick(ImageSource.gallery, (b) => _front = b),
                      onCamera: () => _pick(ImageSource.camera, (b) => _front = b),
                      onClear: () => setState(() => _front = null),
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    _FilePickField(
                      label: s.tr('Verso du document', 'Document back'),
                      required: false,
                      bytes: _back,
                      onGallery: () =>
                          _pick(ImageSource.gallery, (b) => _back = b),
                      onCamera: () => _pick(ImageSource.camera, (b) => _back = b),
                      onClear: () => setState(() => _back = null),
                    ),
                    const SizedBox(height: ColiTripSpacing.s16),
                    _FilePickField(
                      label: s.tr('Photo de vous avec la pièce',
                          'Photo of you with the ID'),
                      hint: s.tr(
                          'Votre visage et le document doivent être nets et lisibles.',
                          'Your face and the document must be sharp and readable.'),
                      required: true,
                      bytes: _selfie,
                      onGallery: () =>
                          _pick(ImageSource.gallery, (b) => _selfie = b),
                      onCamera: () =>
                          _pick(ImageSource.camera, (b) => _selfie = b),
                      onClear: () => setState(() => _selfie = null),
                    ),
                    const SizedBox(height: ColiTripSpacing.s24),
                    Text(s.tr('Informations (facultatif)', 'Details (optional)'),
                        style: ColiTripTypography.labelMedium),
                    const SizedBox(height: ColiTripSpacing.s12),
                    ColiTripTextField(
                        controller: _docNumber,
                        label: s.tr('Numéro du document', 'Document number')),
                    const SizedBox(height: ColiTripSpacing.s16),
                    ColiTripTextField(
                        controller: _docCountry,
                        label: s.tr('Pays d’émission', 'Issuing country')),
                    const SizedBox(height: ColiTripSpacing.s16),
                    InkWell(
                      onTap: _pickExpiration,
                      borderRadius: ColiTripRadius.mdAll,
                      child: InputDecorator(
                        decoration: InputDecoration(
                          labelText: s.tr('Date d’expiration', 'Expiration date'),
                          suffixIcon: const Icon(LucideIcons.calendar,
                              size: ColiTripIconSizes.inline),
                        ),
                        child: Text(
                          _expiration != null
                              ? DateFormat.yMMMd(locale).format(_expiration!)
                              : s.tr('Non renseignée', 'Not provided'),
                          style: ColiTripTypography.bodyLarge.copyWith(
                            color: _expiration != null
                                ? ColiTripColors.inkPrimary
                                : ColiTripColors.inkTertiary,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: ColiTripSpacing.s24),
                    ColiTripPrimaryButton(
                      label: s.tr(
                          'Soumettre ma vérification', 'Submit my verification'),
                      icon: LucideIcons.shieldCheck,
                      loading: _submitting,
                      onPressed: _submit,
                    ),
                    if (_progress != null) ...[
                      const SizedBox(height: ColiTripSpacing.s12),
                      Center(
                          child: Text(_progress!,
                              style: ColiTripTypography.caption)),
                    ],
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Sélection d'un fichier image (galerie / photo) avec aperçu. N'affiche
/// **jamais** le chemin local ; seulement une vignette + « Remplacer ».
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
    return ColiTripObjectCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(required ? '$label *' : label,
                    style: ColiTripTypography.labelLarge),
              ),
              if (hasFile)
                const Icon(LucideIcons.circleCheck,
                    size: ColiTripIconSizes.inline, color: ColiTripColors.success),
            ],
          ),
          if (hint != null) ...[
            const SizedBox(height: ColiTripSpacing.s4),
            Text(hint!, style: ColiTripTypography.bodySmall),
          ],
          const SizedBox(height: ColiTripSpacing.s12),
          if (hasFile) ...[
            ClipRRect(
              borderRadius: ColiTripRadius.mdAll,
              child: Image.memory(bytes!,
                  height: 150, width: double.infinity, fit: BoxFit.cover),
            ),
            const SizedBox(height: ColiTripSpacing.s12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: onGallery,
                    icon: const Icon(LucideIcons.repeat, size: 16),
                    label: Text(s.tr('Remplacer', 'Replace')),
                  ),
                ),
                const SizedBox(width: ColiTripSpacing.s8),
                IconButton(
                  onPressed: onClear,
                  tooltip: s.tr('Retirer', 'Remove'),
                  icon: const Icon(LucideIcons.trash2,
                      size: 18, color: ColiTripColors.error),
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
                const SizedBox(width: ColiTripSpacing.s8),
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
