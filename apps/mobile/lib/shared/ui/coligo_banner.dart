import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

import '../../app/theme.dart';

/// Tonalité d'un bandeau d'information.
enum ColigoBannerTone { info, warning, success }

/// Bandeau d'information doux (icône + texte), pour notes de lecture seule,
/// avertissements MVP, rappels KYC…
class ColigoInfoBanner extends StatelessWidget {
  const ColigoInfoBanner({
    super.key,
    required this.text,
    this.tone = ColigoBannerTone.info,
    this.icon,
  });

  final String text;
  final ColigoBannerTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    late final Color bg;
    late final Color fg;
    late final Color bd;
    late final IconData defaultIcon;
    switch (tone) {
      case ColigoBannerTone.warning:
        bg = const Color(0xFFFFF6E5);
        fg = const Color(0xFF7A5410);
        bd = const Color(0xFFF3D28A);
        defaultIcon = LucideIcons.triangleAlert;
        break;
      case ColigoBannerTone.success:
        bg = const Color(0xFFECFDF3);
        fg = const Color(0xFF027A48);
        bd = const Color(0xFFABEFC6);
        defaultIcon = LucideIcons.circleCheck;
        break;
      case ColigoBannerTone.info:
        bg = ColiGoTheme.tintBlue;
        fg = ColiGoTheme.primaryDark;
        bd = ColiGoTheme.border;
        defaultIcon = LucideIcons.info;
        break;
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(ColiGoTheme.radiusSm),
        border: Border.all(color: bd),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon ?? defaultIcon, size: 17, color: fg),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              text,
              style: TextStyle(color: fg, fontSize: 12.5, height: 1.45, fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );
  }
}
