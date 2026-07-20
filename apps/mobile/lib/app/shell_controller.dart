import 'package:flutter_riverpod/flutter_riverpod.dart';

/// Onglet actif de la navigation basse (**état UI uniquement**, pas de logique
/// métier). Permet à l'accueil de basculer vers Messages / Compte sans dupliquer
/// de route. 0 = Accueil · 1 = Mes colis · 2 = Mes trajets · 3 = Messages · 4 = Compte.
final shellTabProvider = StateProvider<int>((ref) => 0);
