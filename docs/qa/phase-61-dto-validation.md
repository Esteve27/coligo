# ColiGo — PHASE 61 : validation DTO des endpoints sans corps validé

**Date :** 2026-07-18
**Nature :** durcissement de la validation des corps de requête (class-validator),
**sans changement de logique métier**.
**Builds :** backend ✅ · web ✅ · admin ✅.

> Objectif : stabiliser le contrat API avant Flutter en supprimant les corps de
> requête non validés (types TS inline au lieu de DTO class-validator).

---

## 1. Endpoints identifiés

Scan de tous les `@Body()` du backend. La checklist parlait de « 5 endpoints » ;
le compte réel est **7 endpoints** (6 types `XxxBody`, `ConfirmBookingCodeBody`
partagé par 2 routes). Tous ont été corrigés.

| # | Contrôleur | Route | Méthode | Corps avant | Risque | Action |
|---|---|---|---|---|---|---|
| 1 | ai | `/ai/moderation-test` | POST | `ModerationTestBody` (type) | corps non validé (admin-only) | `ModerationTestDto` |
| 2 | ai | `/ai/support-chat` | POST | `SupportChatBody` (type) | corps non validé (appelé par le web) | `SupportChatDto` |
| 3 | bookings | `/bookings/:id/confirm-pickup` | PATCH | `ConfirmBookingCodeBody` (type) | `code` non typé | `ConfirmBookingCodeDto` |
| 4 | bookings | `/bookings/:id/confirm-delivery` | PATCH | `ConfirmBookingCodeBody` (type) | `code` non typé | `ConfirmBookingCodeDto` |
| 5 | payments | `/payments/bookings/:bookingId/initiate` | POST | `InitiatePaymentBody` (type) | `platform` non validé | `InitiatePaymentDto` |
| 6 | payments | `/payments/create-checkout-session` | POST | `CreateCheckoutSessionBody` (type) | `bookingId` non validé → **500** possible | `CreateCheckoutSessionDto` |
| 7 | payments | `/payments/confirm-checkout-session` | POST | `ConfirmCheckoutSessionBody` (type) | `sessionId` non validé | `ConfirmCheckoutSessionDto` |

> Les autres routes à corps utilisaient **déjà** un DTO (ex. `CreateBookingDto`,
> `UpdateBookingDto`, `MarkPaymentPaidDto`, auth, kyc…). Aucun `@Body()` sans DTO
> ne subsiste (vérifié par grep après correction).

## 2. DTOs créés

| Fichier | Champs / validation |
|---|---|
| `ai/dto/moderation-test.dto.ts` | `content?` @IsString @MaxLength(20000) · `conversation?` @IsArray |
| `ai/dto/support-chat.dto.ts` | `message?` @IsString @MaxLength(20000) · `conversation?` @IsArray · `context?` @IsObject |
| `bookings/dto/confirm-booking-code.dto.ts` | `code?` @IsString @MaxLength(64) |
| `payments/dto/initiate-payment.dto.ts` | `platform?` @IsIn(['web','mobile']) |
| `payments/dto/create-checkout-session.dto.ts` | `bookingId` @IsUUID @IsNotEmpty · `platform?` @IsIn(['web','mobile']) |
| `payments/dto/confirm-checkout-session.dto.ts` | `sessionId` @IsString @IsNotEmpty @MaxLength(255) |

**Conventions respectées :** class-validator, pas de `@ApiProperty` (les modules
payments/bookings n'en utilisent pas), champs réellement optionnels laissés
optionnels, pas de validation profonde des sacs libres (`context`,
`conversation`) pour ne pas casser le web existant.

## 3. Anciennes faiblesses → nouvelle validation

- **Corps non whitelistés** : avec un `type` TS, la ValidationPipe globale
  (`whitelist` + `forbidNonWhitelisted`) **ne validait rien**. Désormais, tout
  champ inconnu est rejeté (**400 « property … should not exist »**).
- **`bookingId` non validé** (`create-checkout-session`) : un id mal formé
  atteignait la couche DB → **500**. `@IsUUID` renvoie maintenant un **400**
  propre (« bookingId must be a UUID »). *Seul durcissement de comportement de la
  phase* (un 500 devient un 400 ; aucun corps valide existant n'est impacté — le
  web envoie toujours un uuid).
- **`platform`** (`initiate`, `create-checkout-session`) : valeur libre →
  désormais `@IsIn(['web','mobile'])`.
- **`sessionId` / `bookingId` requis** : absence → 400 explicite.

Aucune règle **paiement / payout / refund / pricing / matching / KYC** modifiée.

## 4. ValidationPipe (inchangée)

`main.ts` : `whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`,
`transformOptions.enableImplicitConversion: true`. **Non modifiée** (règle : pas
de changement brutal).

> ⚠️ **Note importante** : `enableImplicitConversion: true` **coerce** les
> primitives (ex. `123` → `"123"`), donc `@IsString` seul n'attrape pas un nombre
> (il est converti). Les protections réellement efficaces observées :
> `forbidNonWhitelisted`, `@IsIn` (enum), `@IsUUID`, `@IsNotEmpty`, `@MaxLength`.
> C'est le comportement global du projet, laissé tel quel.

## 5. Tests runtime effectués

Backend rebuild + redémarré (nouveau `dist`). Un **compte jetable** authentifié
a servi aux tests puis a été **supprimé** (base revenue à l'état PHASE 59 : 10
comptes). Tous les cas d'erreur sont rejetés **au pipe, avant le service** →
**aucune donnée métier créée** (aucun paiement, aucun booking).

| Endpoint | Cas | Attendu | Obtenu |
|---|---|---|---|
| confirm-checkout-session | `{}` | 400 sessionId requis | **400** ✅ |
| confirm-checkout-session | `{sessionId:"cs_x",extra:"y"}` | 400 champ interdit | **400** ✅ |
| create-checkout-session | `{}` | 400 bookingId requis | **400** ✅ |
| create-checkout-session | `{bookingId:""}` | 400 non vide | **400** ✅ |
| create-checkout-session | `{bookingId:123}` | 400 uuid | **400 « must be a UUID »** ✅ (était 500) |
| create-checkout-session | `{bookingId:"x"}` | 400 uuid | **400** ✅ |
| create-checkout-session | `{bookingId:<uuid inexistant>}` | atteint le service | **404 « Booking introuvable »** ✅ (corps valide → service, non cassé) |
| create-checkout-session | `{bookingId:"x",platform:"foo"}` | 400 enum | **400** ✅ |
| create-checkout-session | `{bookingId:"x",extra:1}` | 400 champ interdit | **400** ✅ |
| initiate | `{platform:"foo"}` | 400 enum | **400** ✅ |
| initiate | `{extra:1}` | 400 champ interdit | **400** ✅ |
| confirm-pickup | `{code:"x",extra:1}` | 400 champ interdit | **400** ✅ |
| confirm-pickup | `{}` (uuid inexistant) | atteint le service | **404** ✅ (code optionnel, service décide) |
| confirm-delivery | `{code:123}` | atteint le service (coercé) | **404** ✅ |
| support-chat | `{message:"hi",bad:"x"}` | 400 champ interdit | **400** ✅ |
| moderation-test | `{}` (non-admin) | 400 admin-only | **400** ✅ |

## 6. Non testé runtime (justifié)

- **Chemins « corps valide → succès »** de `initiate`, `create-checkout-session`,
  `confirm-checkout-session`, `support-chat` valides : non exécutés pour **ne pas
  créer de paiement Stripe / session / ticket** (règles 16-17). La validité du
  corps est prouvée indirectement (un uuid valide atteint le service → 404, pas
  de 400). Le cycle paiement complet reste couvert par les PHASES 56-58.
- **`moderation-test` en admin** : nécessite un compte admin (non recréé) ;
  logique inchangée.

## 7. Impact mobile

Contrat clarifié pour Flutter (voir
[`../mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md)) : corps
stricts (aucun champ superflu), `bookingId` uuid obligatoire, `platform` limité à
`web`/`mobile`. **Aucun changement de route ni de sémantique** — uniquement une
validation plus stricte des entrées.

## 8. Non-régression

| Vérification | Résultat |
|---|---|
| Webhook Stripe (`/payments/webhook`, raw body, SkipThrottle) | ✅ non touché |
| Règles refund / release / payout / pricing | ✅ non touchées |
| Corps valides existants du web (bodies exacts audités) | ✅ compatibles (aucun champ superflu envoyé) |
| `apps/mobile` | ✅ non modifié |
| Builds backend / web / admin | ✅ / ✅ / ✅ |
| Base après tests | ✅ 10 comptes (état PHASE 59 restauré) |

## 9. Limites restantes

- La **coercition implicite** (`@IsString` accepte `123`→`"123"`) subsiste — c'est
  le réglage global du pipe, non modifié ici.
- Les **paramètres d'URL** (ex. `:bookingId`, `:id`) ne sont pas validés par
  `ParseUUIDPipe` : un id mal formé en **path** peut encore provoquer un 500
  (hors périmètre « corps de requête » ; à traiter séparément si souhaité).
- La validation profonde de `context` / `conversation` (sacs libres) est
  volontairement minimale.

## 10. Statut

✅ **PHASE 61 validée.** 7 endpoints migrés vers des DTO class-validator, contrat
API durci et clarifié avant Flutter, bloc paiement/webhook intact, builds verts,
base propre.
