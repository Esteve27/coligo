# PHASE 87-A — Audit support avancé (réponses admin, fil, pièces jointes)

**Date :** 2026-07-22 · **Base :** commit `b4ccbed` (`test(mobile): harden
tracking security qa`). **Nature :** audit **lecture seule** (backend / web /
admin / mobile) + documentation. **Aucun code modifié, aucun ticket réel créé,
aucun secret touché, rien commité.**

## Conclusion courte

**Statut : B — Support avancé PARTIEL ⚠️.** Le **backend, le web et l'admin ont
un support avancé complet** : vrai **fil de discussion** (tickets + messages),
**réponses admin** et **réponses utilisateur**, statut/priorité/catégorie,
résolution/fermeture/réouverture, **notes internes** admin, **notifications
in-app + emails**, et **sécurité owner/admin** stricte. **Deux manques :**
1. **Pièces jointes : ABSENTES partout** (aucun champ fichier, aucun upload).
2. **Mobile : MVP seulement** (créer + lister) — **pas de fil, pas de réponse,
   pas de détail**, non aligné sur web/admin. → Le backend étant prêt, la suite
   naturelle est **87-C (fil support mobile)** puis **87-D (pièces jointes)**.

---

## 1. Backend support — état : **COMPLET (fil réel)** ✅ · Pièces jointes : **ABSENT** ❌

Module `apps/backend/api/src/modules/support/`.

### 1.1 Endpoints réels (`/support-tickets`, tous `JwtAuthGuard`)

| Méthode | Endpoint | Accès | Rôle |
|---|---|---|---|
| `GET` | `/support-tickets` | user | Ping module (`{ status: 'ready' }`) |
| `POST` | `/support-tickets` | user | **Créer** un ticket (crée aussi le 1er message) |
| `GET` | `/support-tickets/me` | user | **Mes** tickets (note admin retirée) |
| `GET` | `/support-tickets/:id` | **owner/admin** | Détail **+ fil de messages** |
| `POST` | `/support-tickets/:id/messages` | **owner/admin** | **Répondre** (utilisateur) |
| `POST` | `/support-tickets/admin/:id/messages` | **admin** | **Répondre** (+ `isInternalNote`) |
| `PATCH` | `/support-tickets/admin/:id/status` | **admin** | Statut/priorité/`adminNote`/`assignToMe` |
| `GET` | `/support-tickets/admin/all` | **admin** | Tous les tickets (relations) |
| `GET` | `/support-tickets/admin/stats` | **admin** | Compteurs par statut/priorité |

### 1.2 Endpoints qui n'existent PAS (à ne pas inventer)

- **Aucun** upload / download de **pièce jointe** (`.../attachments`).
- Aucun endpoint de **suppression** de ticket/message.
- Aucun endpoint de **réouverture** explicite (la réouverture est **implicite** :
  une réponse utilisateur sur un ticket `resolved`/`closed` le repasse `open`).
- Aucune assignation avancée hors `assignToMe` (pas de « assigner à l'admin X »).

### 1.3 Entités & modèle

- `SupportTicketEntity` : `requesterId`, `assignedAdminId`, `status`
  (`open`/`in_progress`/`resolved`/`closed`), `priority`
  (`low`/`normal`/`high`/`urgent`), `category` (`booking`/`payment`/`dispute`/
  `parcel`/`trip`/`account`/`technical`/`other`), `subject`, `description`,
  `related{Booking,Parcel,Trip,Payment,Dispute}Id`, `lastMessageAt`,
  `resolvedAt`, `closedAt`, `adminNote`, `metadata` (jsonb), `messages[]`.
- `SupportTicketMessageEntity` (**le fil**) : `ticketId`, `senderId`, `message`,
  `isAdmin`, `isInternalNote`, `metadata`, `createdAt`. **Aucun champ fichier.**

### 1.4 Réponses aux questions backend

- Un utilisateur peut **créer** un ticket : **oui**.
- Voir **ses** tickets : **oui** (`/me`, scopé `requesterId`).
- Admin voit **tous** les tickets : **oui** (`/admin/all`, `validateAdmin`).
- Admin peut **répondre** : **oui** (`/admin/:id/messages`, + note interne).
- Utilisateur peut **répondre dans le fil** : **oui** (`/:id/messages`), **sauf**
  ticket `closed` (400 « créez un nouveau ticket ») ; répondre à `resolved`/
  `closed` (non fermé) rouvre le ticket.
- Réponses stockées comme **messages séparés** : **oui** (table dédiée).
- Le ticket contient un **vrai thread** : **oui** (`messages[]` triés par date).
- **Pièces jointes** : **non** (absentes).
- **Notifications support** : **oui** (voir §7).
- Les permissions empêchent de lire le ticket d'un autre : **oui** —
  `findOne` et `findTicketForReply` lèvent `Forbidden` si `role !== admin` et
  `requesterId !== user.id`.

### 1.5 Sécurité / confidentialité (backend)

- **Owner/admin guards** sur détail, réponse et toutes les routes admin.
- **`adminNote`** retiré pour le demandeur (`sanitizeTicketForRequester`).
- **Messages `isInternalNote`** filtrés pour le demandeur ; expéditeur réduit à
  `{ id, firstName, lastName }` (`sanitizeMessageForRequester`).
- `isInternalNote` **forcé à false** pour un non-admin.
- Audit log sur création / réponse / changement de statut.

---

## 2. Web utilisateur — état : **SUPPORT RÉEL COMPLET (fil)** ✅

`apps/web/src/app/support/page.tsx`.

- Liste `GET /support-tickets/me`, sélection `GET /support-tickets/:id`, **fil de
  messages** affiché avec distinction `isAdmin`, **formulaire de réponse**
  (`POST /support-tickets/:id/messages`), création `POST /support-tickets`.
- **Pièces jointes : aucune** (aucun `FormData`/`multipart`/champ fichier).
- Pas de contenu factice : implémentation réelle. Les tickets sont surtout créés
  par « ColiGo Assistance » (IA) puis suivis/répondus ici.

**Réponses :** support réel ✅ ; créer un ticket ✅ ; consulter le fil ✅ ;
répondre après création ✅ ; voir les réponses admin ✅ ; joindre des fichiers
❌ ; éléments factices : aucun.

---

## 3. Admin — état : **COMPLET** ✅

`apps/admin/src/app/support/page.tsx`.

- Stats (`/admin/stats`), liste (`/admin/all`), détail (`/support-tickets/:id`),
  **réponse admin** avec **note interne** (`/admin/:id/messages`,
  `isInternalNote`), mise à jour **statut/priorité/`adminNote`/`assignToMe`**
  (`/admin/:id/status`). Filtres statut/priorité/catégorie. Fil complet affiché.
- **Pièces jointes : aucune.**

**Réponses :** l'admin répond réellement ✅ ; réponse sauvegardée ✅ ;
l'utilisateur la voit ✅ (notif + email + fil) ; clôturer/rouvrir ✅ (statut) ;
fil complet ✅ ; pièces jointes ❌ ; actions protégées par `validateAdmin` (aucune
action dangereuse non gardée détectée dans le périmètre support).

---

## 4. Mobile — état : **MVP SEULEMENT (non aligné)** ⚠️

`apps/mobile/lib/features/support/` + `shared/models/support_ticket.dart`.

- `support_service.dart` : **`myTickets()`** (`GET /support-tickets/me`) +
  **`create()`** (`POST /support-tickets`). **Rien d'autre.**
- `support_screen.dart` : **liste** de mes tickets + **création** (route
  `/support/new`). **Pas de route `/support/:id`, pas d'écran de détail.**
- `support_ticket.dart` : parse `id`, `subject`, `category`, `status`,
  `priority`, `createdAt`. **Ne parse ni `description`, ni `messages`, ni
  `lastMessageAt`.**
- **Aucun test support mobile.**

**Réponses :** créer un ticket ✅ ; consulter ses tickets ✅ ; afficher les
réponses admin **❌** ; vrai fil de discussion **❌** ; répondre à un ticket
existant **❌** ; joindre des fichiers **❌** ; aligné web/admin/backend **❌**
(mobile MVP alors que le contrat backend expose déjà le fil complet).

**Note :** grâce à PHASE 85-B, une notification support (`type: system` +
`data.ticketId`) navigue vers `/support` (la **liste**) — pas vers le détail du
ticket (écran inexistant).

---

## 5. Pièces jointes support — état : **ABSENT partout** ❌

- Upload : ❌ · Stockage : ❌ · Téléchargement : ❌ · Garde owner/admin : n/a ·
  Taille max / types MIME / scan : n/a · Affichage web/admin/mobile : ❌.
- **Impact sécurité :** aucune surface d'attaque « upload » actuellement (pas de
  fichier). Les ajouter nécessitera : stockage sécurisé, gardes owner/admin au
  download, limites taille + whitelist MIME, idéalement scan antivirus — **phase
  dédiée 87-D, backend d'abord.**

---

## 6. Notifications support — état : **COMPLET pour réponses/statut** ✅ (création = email seul)

| Événement | In-app | Email | Destinataire |
|---|---|---|---|
| Ticket **créé** | ❌ (aucune) | ✅ | demandeur |
| **Admin répond** (hors note interne) | ✅ | ✅ | demandeur |
| **Statut** changé (ou priorité) | ✅ | ✅ | demandeur |
| **Utilisateur répond** | ✅ | — | admin assigné |
| Ticket **fermé/résolu** | ✅ (via statut) | ✅ (via statut) | demandeur |

- Notifications in-app = `type: system`, `data.ticketId` (+ `messageId`,
  `status`, `url: /support?ticketId=...`).
- **Le mobile reçoit/affiche** ces notifications (système in-app 85-B) et peut
  naviguer vers `/support` (liste). Manque : navigation vers le **détail** du
  ticket (écran mobile inexistant) et notification in-app à la **création**.

---

## 7. Sécurité owner/admin (synthèse)

- Détail & réponse : **owner ou admin** uniquement (403 sinon).
- Routes `/admin/*` : **admin** uniquement (`validateAdmin`).
- Notes internes & `adminNote` : **jamais** exposées au demandeur.
- Ticket `closed` : réponse utilisateur refusée (400).
- **Risque relevé :** aucun dans le périmètre support (les gardes sont en place).
  Rappel hors périmètre : le durcissement `bookings.update`/`paymentStatus`
  (86-A §1.8) reste une phase backend distincte.

---

## 8. Tableau de compatibilité (support avancé)

| Besoin support avancé | Backend | Web | Admin | Mobile | Action nécessaire | Risque |
|---|---|---|---|---|---|---|
| Créer un ticket | ✅ | ✅ | ✅ (via user) | ✅ | — | faible |
| Lister mes tickets | ✅ | ✅ | ✅ | ✅ | — | faible |
| Voir le détail d'un ticket | ✅ | ✅ | ✅ | ❌ | **87-C** (écran détail mobile) | moyen |
| Réponse admin | ✅ | ✅ (affichée) | ✅ | ❌ (non affichée) | **87-C** | moyen |
| Réponse utilisateur | ✅ | ✅ | ✅ | ❌ | **87-C** | moyen |
| Fil de discussion complet | ✅ | ✅ | ✅ | ❌ | **87-C** | moyen |
| Clôturer un ticket | ✅ | — | ✅ | ❌ | admin only (ok) | faible |
| Rouvrir un ticket | ✅ (implicite) | ✅ (via réponse) | ✅ | ❌ | **87-C** (réponse rouvre) | faible |
| Changer statut | ✅ | — | ✅ | ❌ | admin only (ok) | faible |
| Priorité / catégorie | ✅ | catégorie création | ✅ | catégorie création | — | faible |
| Notifications support | ✅ | ✅ | ✅ | ✅ (in-app 85-B) | (87-C : deep-link détail) | faible |
| Pièces jointes | ❌ | ❌ | ❌ | ❌ | **87-D** (backend d'abord) | élevé si requis |
| Upload sécurisé | ❌ | ❌ | ❌ | ❌ | **87-D** | élevé |
| Téléchargement sécurisé | ❌ | ❌ | ❌ | ❌ | **87-D** | élevé |
| Garde owner/admin | ✅ | ✅ | ✅ | n/a | — | faible |
| Tests automatisés | ✅ (backend) | partiel | partiel | ❌ | **87-C** (tests mobile) | moyen |
| Mobile aligné web/admin | — | — | — | ❌ | **87-C** | moyen |

---

## 9. Recommandation

**Verdict global : B — Support avancé PARTIEL ⚠️.** Le fil avancé existe et est
sécurisé côté **backend/web/admin** ; les **pièces jointes sont absentes partout**
et le **mobile reste MVP** (pas de fil/réponse/détail).

Suite recommandée (par priorité) :

1. **PHASE 87-C — Support avancé mobile** (backend **prêt**) : écran **détail
   ticket** (`GET /support-tickets/:id`), affichage du **fil** (messages, badge
   admin), **réponse utilisateur** (`POST /support-tickets/:id/messages`),
   parsing `description`/`messages`/`lastMessageAt`, refresh + notifications, et
   **tests**. Deep-link notification support → détail du ticket.
2. **PHASE 87-D — Pièces jointes support** : **backend d'abord** (champ/endpoints,
   stockage, gardes owner/admin, limites taille + MIME, scan), puis web/admin/
   mobile.
3. **PHASE 87-E — QA sécurité support avancé** (mobile) : rôles, note interne
   jamais visible, ticket fermé, erreurs réseau, double-tap réponse.
4. **PHASE 87-B (backend/admin)** : **non nécessaire** — déjà complet (sauf 87-D).
5. **PHASE 87-F — Audit global préproduction mobile** : après 87-C/D/E.

**Recommandation immédiate : PHASE 87-C (fil support mobile).**
