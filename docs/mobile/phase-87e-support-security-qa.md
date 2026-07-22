# PHASE 87-E — QA sécurité & robustesse support avancé mobile

**Date :** 2026-07-22 · **Base :** commit `cd99c2f` (`feat(mobile): add advanced
support thread`). **Périmètre :** `apps/mobile` uniquement. **Aucun endpoint
inventé, aucun contrat API modifié, backend/web/admin intacts, aucune route admin
exposée, aucune pièce jointe, aucun secret touché, rien commité.**

## Objectif

QA ciblée du support avancé mobile (87-C) : accès/routes, payload de réponse,
fil, statuts, notes internes, erreurs backend, double-tap, champs vides, absence
de routes admin et de pièces jointes — avant les pièces jointes (87-D) ou l'audit
préprod (87-F).

---

## 1. Points QA vérifiés

| Point | État |
|---|---|
| Liste → `GET /support-tickets/me` | ✅ |
| Création → `POST /support-tickets` | ✅ |
| Détail → `GET /support-tickets/:id` | ✅ |
| Réponse → `POST /support-tickets/:id/messages` | ✅ |
| **Aucune** URL contenant `/admin` appelée | ✅ (test invariant) |
| Réponse : body **strictement `{ message }`** | ✅ |
| Jamais `isAdmin`/`isInternalNote`/`status`/`priority`/`adminNote` envoyés | ✅ |
| Aucun fichier/pièce jointe envoyé | ✅ |
| Contenu du message **jamais loggé** | ✅ |
| Notes internes **jamais affichées** (filtre défensif) | ✅ |
| Ticket **fermé** → réponse masquée + notice | ✅ |
| Ticket **résolu** → réponse possible (rouvre côté backend) | ✅ |
| Statut **inconnu / null** → pas de crash | ✅ |
| Erreur backend → message clair | ✅ |
| **Erreur → texte saisi préservé** (pas de vidage) | ✅ |
| Succès → champ vidé **uniquement** après réussite + refresh | ✅ |
| **Anti double-tap** (un seul POST) | ✅ |
| Loading réinitialisé après erreur (bouton réactivé) | ✅ |
| Message **vide/espaces** bloqué | ✅ |
| Message **très long** (4000) → rendu sans crash | ✅ |
| Aucune action admin visible (statut/priorité/note/assignation) | ✅ |
| Aucune affordance de pièce jointe | ✅ |
| Navigation liste → détail stable | ✅ |
| Notification vers `/support` toujours compatible | ✅ (route préservée) |
| Ticket partiel / champs null → pas de crash | ✅ |

## 2. Corrections effectuées

**Aucune correction applicative nécessaire.** L'audit a confirmé que
l'implémentation 87-C respecte déjà toutes les exigences de sécurité/robustesse :
- réponse = `{ message }` trimé, aucune route `/admin`, notes internes filtrées ;
- `_replyController.clear()` **uniquement** dans le chemin succès (avant le
  `catch`) → l'erreur **préserve** le texte ;
- `finally { … _sending = false }` → jamais de loading bloqué ;
- garde `_sending` + bouton désactivé → anti double-tap ;
- `isClosed` masque le champ pour `closed` seulement.

Cette phase ajoute donc **uniquement des tests de non-régression** (+ doc).

## 3. Routes autorisées (mobile)

`GET /support-tickets/me`, `POST /support-tickets`, `GET /support-tickets/:id`,
`POST /support-tickets/:id/messages`.

## 4. Routes interdites (jamais appelées côté mobile)

`POST /support-tickets/admin/:id/messages`, `PATCH /support-tickets/admin/:id/
status`, `GET /support-tickets/admin/all`, `GET /support-tickets/admin/stats`.
**Test d'invariant** : aucune URL produite par `SupportService` ne contient
`/admin`.

## 5. Payloads confirmés

- **Réponse** : `{ "message": "<texte trimé>" }` — **rien d'autre**.
- **Création** (inchangée, 87-C) : `{ category, subject, description, priority? }`
  — `priority` est un champ **légitime de création** (accepté par
  `CreateSupportTicketDto`) ; il n'est **jamais** envoyé lors d'une réponse ni
  d'une mise à jour (le mobile ne met pas à jour de ticket).

## 6. Règles fil / réponse

- Fil trié par le backend ; bulles **« Vous »** (utilisateur, droite) vs
  **« Support ColiGo »** (admin, gauche, badge).
- Message vide/espaces → bloqué (message « Écrivez un message… »).
- Envoi : loading + anti double-tap ; succès → champ vidé + fil rafraîchi +
  SnackBar ; erreur → message clair **et texte conservé**.

## 7. Règles statuts

| Statut | Réponse mobile |
|---|---|
| `open` | autorisée |
| `in_progress` | autorisée |
| `resolved` | autorisée (le backend **rouvre**) |
| `closed` | **masquée** + notice « Ce ticket est fermé… » |
| inconnu / `null` | champ affiché (backend fait autorité), **aucun crash** |

Le mobile **ne modifie jamais** statut/priorité/`adminNote`.

## 8. Sécurité notes internes

- Backend : filtre `isInternalNote` pour le demandeur.
- Mobile : **re-filtre** au parsing (`SupportTicketDetail.fromJson`) — même si un
  message `isInternalNote:true` apparaissait par erreur, il n'est **pas** affiché
  (test avec fake data le vérifie).

## 9. Absence de pièces jointes

Aucun modèle, aucun upload/download, aucune affordance UI (icône/label). Test :
`find.byIcon(paperclip)` = néant, aucun libellé « Joindre » / « pièce jointe ».
→ Sujet reporté à **87-D** (backend d'abord).

## 10. Absence de routes admin

Aucun contrôle admin dans l'écran détail : pas de `DropdownButton` (statut/
priorité), pas de `Switch`, pas de libellé « Note interne » / « Assigner » /
« Changer le statut ». L'utilisateur peut **seulement** créer / lister / lire /
répondre.

## 11. Tests ajoutés

`test/support_security_qa_test.dart` (+8) :
- **service** : aucune URL `/admin` (myTickets/create/getTicket/reply) + endpoints
  exacts ; réponse body strictement `{ message }` ;
- **détail** : erreur backend **conserve le texte** + bouton réactivé ; message
  espaces uniquement → bloqué, aucun appel ; message **très long** → rendu sans
  crash ; statut **inconnu** → champ visible sans crash ; statut **null** → pas de
  crash ; **aucune** affordance admin (Dropdown/Switch/labels) ni pièce jointe.

Rappel couverture 87-C (toujours verte) : payload `{message}` + champs interdits,
note interne filtrée, fermé/résolu, message vide, double-tap, erreur affichée,
navigation liste→détail, parsing tolérant.

**Total mobile : 166/166 tests** (158 → 166, +8). Mocks/fakes uniquement, aucun
réseau réel, **aucun ticket réel créé**.

## 12. Limites restantes

- Pièces jointes absentes → **87-D** (backend d'abord).
- Pas de deep-link notification vers le **détail** d'un ticket (ouvre `/support`).
- Le mobile ne change pas statut/priorité (réservé admin — voulu).
- Double-tap sur une carte de la liste empile deux détails (sans crash) — mineur.

## 13. Prochaine phase recommandée

- **PHASE 87-D — Pièces jointes support** (backend d'abord : champ/endpoints,
  stockage, gardes owner/admin, limites taille + MIME, scan) puis web/admin/mobile.
- **PHASE 87-F — Audit global préproduction mobile**.
- (Optionnel) deep-link notification support → `/support/:ticketId`.
