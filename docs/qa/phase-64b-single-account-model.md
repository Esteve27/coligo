# ColiGo — PHASE 64-B : modèle « compte unique »

**Date :** 2026-07-18
**Nature :** audit complet + corrections pour appliquer définitivement le modèle
**compte unique** (backend + web + admin + docs). **Aucune migration, aucun
changement de paiement/payout/refund/pricing.**
**Builds :** backend ✅ · web ✅ · admin ✅.

---

## 1. Règle produit figée

- ColiGo utilise **un seul compte utilisateur**.
- Un même compte peut **envoyer des colis** ET **publier des trajets**.
- « Expéditeur » / « Voyageur » ne sont **pas** des types de comptes : ce sont
  des **usages / rôles transactionnels** (position dans une réservation donnée).
- L'utilisateur ne doit jamais avoir l'impression de devoir créer deux comptes.
- Le mobile Flutter partira de cette logique.

## 2. Distinction : rôle transactionnel vs type de compte

| Notion | Nature | Décision PHASE 64-B |
|---|---|---|
| `booking.senderId` / `booking.travelerId` | **Rôle transactionnel** (qui envoie / qui transporte CETTE réservation) | **Conservé** — indispensable métier |
| `parcel.senderId`, `trip.travelerId` | **Propriété** d'un colis / trajet | **Conservé** |
| `user.role` (`sender`/`traveler`) | Était utilisé comme **type de compte** | **Neutralisé** : ne gate plus aucune capacité (hors `admin`) |
| Rôle `admin` | Rôle **système** | **Conservé** (admin vs utilisateur) |

## 3. Audit — traces trouvées

**Backend (restrictions « type de compte ») :**
1. `account-access.service.ts` `assertCanCreateTrip` : `role !== TRAVELER` →
   *« Seul un voyageur peut publier un trajet. »*
2. `trips.service.ts` `create` : **doublon** `role !== 'traveler'` → même refus.
3. `payouts.service.ts` `findAll` : un compte `role !== 'traveler'` recevait une
   **liste vide** de versements (au lieu d'être scopé par `travelerId`).
4. `auth/dto/register.dto.ts` : inscription présentée comme « rôle choisi »
   (sender/traveler).

**Web (expérience deux comptes) :**
5. `register/page.tsx` : **sélecteur de profil** Expéditeur/Voyageur (radiogroup).
6. `account/page.tsx` : badge « Espace voyageur / expéditeur », dashboard dont
   **toutes** les actions étaient branchées par rôle (`isTravelerAccount`), badge
   de profil « Voyageur/Expéditeur vérifié ».
7. `wallet/page.tsx` : portefeuille **réservé aux voyageurs** (blocage par rôle).
8. `parcels/page.tsx` / `trips/page.tsx` : listes **réservées** aux
   sender / traveler (blocage par rôle) + `belongsToUser` filtrant par rôle.
9. `login/page.tsx`, `lib/api.ts` : « connecte-toi avec un compte expéditeur ou
   voyageur ».
10. `lib/i18n.ts` : `becomeTraveler` « Devenir voyageur », `senderOnly*`,
    `travelerOnly*`, `errorSenderOnly`, `errorTravelerOnly`, `publishedNote`
    « votre compte voyageur ».

**Admin (affichage faux « type de compte ») :**
11. `users/page.tsx` : labels « Expéditeur/Voyageur », stats « Expéditeurs /
    Voyageurs », filtre, sous-titre.
12. `account-moderation/page.tsx` : label rôle « Expéditeur/Voyageur » + filtre.

## 4. Corrections réalisées

**Backend :**
- `assertCanCreateTrip` : **gate de rôle retiré**. Restent : propriété du trajet,
  statut de compte, **KYC** (sécurité, appliquée à tout compte).
- `trips.service.create` : doublon de gate de rôle **retiré** (ownership conservé).
- `payouts.findAll` : tout non-admin est scopé par `travelerId` (plus de liste
  vide selon le rôle).
- `register.dto.ts` : `role` documenté **optionnel / compat**, n'ouvre aucune
  capacité ; défaut `sender`.

**Web :**
- `register` : sélecteur de profil **supprimé** ; message « Un seul compte :
  envoyez des colis et publiez des trajets. Pas besoin de créer deux comptes. » ;
  `role` retiré du payload (type `RegisterPayload.role` → optionnel).
- `account` : badge « **Espace ColiGo** » ; dashboard **actions doubles pour
  tous** (Envoyer un colis, Publier un trajet, Mes colis, Mes trajets, Mes
  réservations) sans branche de rôle ; badge de profil → **état d'identité**
  (« Identité vérifiée / en attente / non vérifiée »).
- `wallet` : **accessible à tout compte** (blocage « réservé aux voyageurs »
  supprimé) ; solde à zéro si aucun gain.
- `parcels` / `trips` : listes **accessibles à tout compte** (gate de rôle
  supprimé) ; `belongsToUser` juge par **id** du propriétaire ; `trips` conserve
  le blocage **KYC** (appliqué à tout compte non vérifié).
- `login` / `lib/api.ts` / `lib/i18n.ts` : formulations « compte ColiGo »,
  `becomeTraveler` → « Publier un trajet », textes `*Only*` neutralisés.

**Admin :**
- `users` / `account-moderation` : rôle affiché = **rôle système** (Admin /
  Utilisateur) ; stats et filtres reformulés ; sous-titre « comptes ColiGo ».

## 5. Conservé volontairement (justifié)

- `senderId` / `travelerId` sur `bookings` / `parcels` / `trips` : **rôles
  transactionnels**, indispensables au métier (paiement, payout, litiges).
- Colonnes / enum `UserRole` en base : **inchangés** (aucune migration
  destructive, règle 14). `role` est simplement neutralisé côté logique.
- Admin `bookings` / `disputes` : « Expéditeur/Voyageur » y désignent les parties
  **d'une réservation précise** → conservés (transactionnels, corrects).
- **KYC** requis pour transporter : garde-fou de sécurité, **pas** un type de
  compte.

## 6. Tests réalisés (runtime)

Backend redémarré (nouveau build), compte jetable (supprimé après → base = 10
comptes), aucune donnée métier créée.

| Test | Attendu | Obtenu |
|---|---|---|
| `register` sans `role` | rôle `sender` par défaut | **`sender`** ✅ |
| `GET /trips` (compte sender) | 200 (pas de blocage rôle) | **200** ✅ |
| `POST /trips` (sender **sans KYC**, payload complet) | bloqué par **KYC**, pas par le rôle | **`TRAVELER_KYC_REQUIRED`** ✅ (plus de « Seul un voyageur… ») |
| `GET /payouts` (compte sender) | 200 + liste (vide), pas d'erreur | **200 `[]`** ✅ |

> **Preuve centrale** : un compte au rôle `sender` atteint désormais le contrôle
> **KYC** pour publier un trajet — la barrière « type de compte » a disparu, seule
> subsiste l'exigence d'identité vérifiée (légitime, appliquée à tout compte).

**Recherche finale** (web + admin) : aucune trace « compte voyageur/expéditeur »,
« type de compte », « réservé aux voyageurs/expéditeurs », « devenir voyageur »,
« deux comptes » (hors les messages **positifs** « pas besoin de créer deux
comptes »).

## 7. Impacts Flutter

- Un seul écran d'inscription (compte ColiGo), **sans** choix de rôle.
- Deux actions principales : **Envoyer un colis**, **Publier un trajet**.
- Navigation : Accueil · Mes colis · Mes trajets · Messages · Compte.
- Un éventuel sélecteur « Envois / Trajets » = **filtre d'affichage**, pas une
  permission. Détail : [`../mobile/mobile-api-contract.md`](../mobile/mobile-api-contract.md) (§ Règle compte unique).

## 8. Limites restantes

- L'enum `UserRole` conserve `sender`/`traveler`/`recipient` en base (neutralisés,
  non migrés — cohérent avec « pas de migration destructive »). Un nettoyage de
  schéma éventuel se fera avec une stratégie de migration dédiée (hors périmètre).
- Les fichiers `*.backup*` du web (historiques) contiennent encore d'anciens
  libellés — non actifs, non inclus au build (nettoyage cosmétique séparé).
- KYC reste requis pour publier un trajet (choix produit assumé, pas une
  séparation de compte).

## 9. Statut

✅ **PHASE 64-B validée.** Modèle compte unique appliqué : aucun compte séparé
expéditeur/voyageur, un même compte envoie des colis ET publie des trajets,
`sender`/`traveler` = rôles transactionnels. Paiement/webhook/payout/refund/
BUG-11/BUG-12 intacts, builds verts, base propre.
