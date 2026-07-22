# PHASE 87-C — Support avancé mobile (détail, fil, réponse utilisateur)

**Date :** 2026-07-22 · **Base :** commit `a4ac9dc` (`docs(mobile): audit
advanced support contract`). **Périmètre :** `apps/mobile` uniquement. **Aucun
endpoint inventé, aucun contrat API modifié, backend/web/admin intacts, aucune
route admin exposée, aucune pièce jointe, aucun secret touché, rien commité.**

## Objectif

Aligner le mobile sur le support avancé déjà prêt côté backend/web/admin :
**détail d'un ticket**, **fil de discussion** complet, affichage des **réponses
admin**, et **réponse utilisateur** — en réutilisant strictement les endpoints
existants. Aucune pièce jointe (hors périmètre).

---

## 1. Endpoints utilisés (existants, contrat inchangé)

| Méthode | Endpoint | Usage mobile |
|---|---|---|
| `GET` | `/support-tickets/me` | Liste de mes tickets (déjà présent) |
| `POST` | `/support-tickets` | Création (déjà présent) |
| `GET` | `/support-tickets/:id` | **Détail + fil** (nouveau) |
| `POST` | `/support-tickets/:id/messages` | **Réponse utilisateur** `{ message }` (nouveau) |

**Routes admin JAMAIS appelées côté mobile** : `admin/:id/messages`,
`admin/:id/status`, `admin/all`, `admin/stats`.

## 2. Modèles mobile ajoutés

`features/support/support_models.dart` (nouveau, hors `shared/models` pour rester
dans le périmètre) :
- **`SupportTicketMessage`** : `id`, `text` (← champ backend **`message`**),
  `isAdmin`, `createdAt`, `authorName` (reconstruit depuis `sender.firstName/
  lastName`).
- **`SupportTicketDetail`** : `id`, `subject`, `description`, `category`,
  `priority`, `status`, `createdAt`, `updatedAt`, `messages[]`, getter `isClosed`.

Parsing **tolérant** (aucun crash si champ/`messages` absent ou mal formé) et
**défense en profondeur** : toute entrée `isInternalNote == true` est **filtrée**
au parsing → une note interne n'est **jamais** affichée à l'utilisateur (le
backend la retire déjà, le mobile double la garde).

Le modèle **liste** `shared/models/support_ticket.dart` reste inchangé.

## 3. Méthodes service ajoutées (`support_service.dart`)

- `getTicket(id)` → `GET /support-tickets/:id` → `SupportTicketDetail`.
- `replyToTicket(id, message)` → `POST /support-tickets/:id/messages` avec
  **`{ message }` uniquement** ; renvoie le ticket mis à jour (fallback
  `GET /:id`). **N'envoie jamais** `isAdmin`, `isInternalNote`, `status`,
  `priority`, `adminNote`. Le contenu du message **n'est pas journalisé**.

Provider : `features/support/support_providers.dart` →
`supportTicketProvider` (`FutureProvider.autoDispose.family<..., String>`).

## 4. Route mobile ajoutée

`router.dart` : `GoRoute('/support/:id')` → `TicketDetailScreen`, enregistrée
**après** `/support/new` (littéral avant paramètre, convention déjà utilisée pour
`/parcels`). Les routes existantes `/support` et `/support/new` sont préservées :
une notification support qui pointe vers `/support` (liste) **fonctionne toujours**.

## 5. Écran détail (`ticket_detail_screen.dart`)

- En-tête : sujet, **badge de statut**, catégorie, priorité, date, description.
- **Fil de discussion** : bulles différenciées **utilisateur** (« Vous », à
  droite) / **support** (« Support ColiGo », à gauche, badge admin).
- États : chargement (`LoadingView`), erreur (`ErrorStateView` + retry),
  fil vide (« Aucun message… »). **Pull-to-refresh**.
- **Champ de réponse** + bouton « Envoyer » : indicateur de chargement,
  **anti double-tap** (`_sending`), succès → **champ vidé + fil rafraîchi +
  SnackBar**, erreur backend → message clair (`ApiException`), sinon message
  générique.

## 6. Règles de statut (réponse)

- **`closed`** → champ de réponse **masqué**, notice « Ce ticket est fermé… »
  (le backend refuserait la réponse : 400).
- **`resolved`** → réponse **autorisée** (le backend la **rouvre** ; on n'empêche
  donc pas la saisie).
- `open` / `in_progress` → réponse autorisée.
- Le mobile **ne change jamais** statut/priorité/`adminNote` (aucun contrôle).

## 7. Écran liste (amélioration, sans refonte)

Chaque carte ticket est désormais **cliquable** → `/support/:id`. Création,
statut/catégorie affichés et rafraîchissement liste (après création) conservés.

## 8. Sécurité owner/admin confirmée

- `GET /support-tickets/:id` et `POST /:id/messages` sont **réservés au
  propriétaire** côté backend (403 sinon) — le mobile s'appuie dessus.
- **Aucune route `/admin`** exposée/appelée côté mobile.
- **Notes internes** jamais affichées (backend + garde mobile).
- Réponse mobile = **`{ message }`** strict (aucun champ privilégié).
- Contenu des messages **non journalisé**.

## 9. Absence de pièces jointes

Aucun upload/download, aucun modèle de pièce jointe, aucun champ fichier — **hors
périmètre** (voir PHASE 87-D : backend d'abord).

## 10. Tests ajoutés

`test/support_advanced_test.dart` (service + modèles) :
- `getTicket` → bon endpoint + parsing détail ;
- `replyToTicket` → `POST /:id/messages` avec `{ message }` ; **jamais** de champ
  interdit ; fallback `GET /:id` ; erreur propagée ;
- parsing fil user/admin (auteur reconstruit), **note interne filtrée**, sans
  messages / messages non-liste / champs null → aucun crash ; `isClosed` correct.

`test/support_detail_widget_test.dart` (widget + navigation) :
- détail affiche sujet/description/catégorie/priorité/statut ;
- fil : labels « Support ColiGo » vs « Vous » ; champ réponse visible (ouvert),
  **aucun sélecteur admin** ; **fermé** → pas de champ + notice ; **résolu** →
  réponse possible ; message vide bloque ; réponse valide → **un seul appel** +
  champ vidé + fil rafraîchi ; **double-tap** → un seul appel ; erreur backend →
  message clair ; **navigation liste → détail** au tap.

**Total mobile : 158/158 tests** (137 → 158, +21). Mocks/fakes uniquement, aucun
réseau réel, **aucun ticket réel créé**.

## 11. Limites restantes

- **Pièces jointes** : absentes (→ **87-D**, backend d'abord).
- Le mobile ne change pas statut/priorité (réservé admin — voulu).
- Pas de deep-link notification vers le **détail** d'un ticket : une notif
  support ouvre `/support` (liste). Amélioration possible : router
  `system + ticketId` → `/support/:ticketId`.
- Pas de pagination du fil (les tickets support ont peu de messages).

## 12. Prochaine phase recommandée

- **PHASE 87-D — Pièces jointes support** (backend d'abord : champ/endpoints,
  stockage, gardes owner/admin, limites taille + MIME, scan), puis web/admin/
  mobile.
- **PHASE 87-E — QA sécurité support avancé mobile** : rôles, note interne jamais
  visible, ticket fermé, erreurs réseau, double-tap.
- (Optionnel) deep-link notification support → détail du ticket.
