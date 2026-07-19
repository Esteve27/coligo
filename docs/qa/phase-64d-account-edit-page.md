# ColiGo — PHASE 64-D : page « Modifier mes informations » + séparation KYC

**Date :** 2026-07-18
**Nature :** correction UX — vraie page d'édition du profil, séparée de la
vérification KYC. **Aucun backend métier modifié, aucune migration, logique
compte unique préservée.**
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Problème initial

Sur `/account`, la carte **Identité** avait un bouton **« Modifier »** pointant
vers `/kyc?mode=identity-edit`. Incohérent :
- **KYC** = vérifier l'identité (upload de pièces, revue par ColiGo) ;
- **Modifier** = éditer les informations personnelles du profil.

De plus, la page KYC **n'a jamais géré** le paramètre `mode=identity-edit` (il
était ignoré) : le bouton ne permettait donc aucune édition de profil.

## 2. Décision produit

Créer une page dédiée **`/account/edit`** :
- Bouton « Modifier » (carte Identité) → **`/account/edit`**.
- Bouton « Vérifier mon identité » (carte Vérification) → **`/kyc`** (inchangé).
- La page KYC reste **exclusivement** dédiée à la vérification d'identité.

## 3. Page créée

`apps/web/src/app/account/edit/page.tsx` — client component, cohérent avec Mon
espace (même `AppNavbar`, même fond `account-dashboard-page`, carte premium
centrée).

- Titre : **« Modifier mes informations »**
- Sous-texte : **« Mettez à jour les informations de votre compte ColiGo. »**
- Boutons : **« Enregistrer les modifications »** + **« Annuler »** → `/account`.
- Après succès : message clair + lien **« Retour à mon espace »** ; le profil
  local/session est rafraîchi (`refreshUserProfileFromApi`).
- En cas d'erreur : message propre via `getFriendlyApiErrorMessage` (jamais de
  JSON brut).

## 4. Champs supportés

Endpoint réutilisé : **`PATCH /users/:id`** (existant, `UpdateUserDto`,
ownership vérifiée par `validateSelfOrAdmin`).

| Champ | Modifiable | Note |
|---|:--:|---|
| Prénom (`firstName`) | ✅ | |
| Nom (`lastName`) | ✅ | |
| Téléphone (`phone`) | ✅ | optionnel |
| Pays (`country`) | ✅ | liste déroulante |
| Ville (`city`) | ✅ | |
| **Email** | ❌ **lecture seule** | « L'adresse courriel ne peut pas être modifiée depuis cette page. » Le backend **retire** `email` du payload pour un compte non-admin. |

**Champs non exposés (volontairement)** : `role`, `trustScore`,
`isEmailVerified`, `isKycVerified` — retirés par le backend
(`sanitizeUpdateDtoForNonAdmin`) et non présentés à l'utilisateur.
**Adresse complète** : **non disponible** dans l'entité / le DTO → non affichée
(pas de faux champ inventé).

## 5. Endpoint utilisé

**`PATCH /users/:id`** — **aucun changement backend nécessaire** (endpoint,
DTO et sanitization déjà en place). Le front n'ajoute que le type `phone?` à
`AuthUser` (frontend) pour préremplir le champ.

## 6. KYC — vérification

- `/kyc` **inchangée** : aucun texte ne laisse croire qu'elle édite le profil
  (titres orientés « soumettre / vérifier l'identité »).
- Le paramètre `?mode=identity-edit` **n'était pas référencé** par la page KYC
  (ignoré) ; il n'est plus produit par `/account`. **Ancien paramètre non
  utilisé** — laissé tel quel (aucune suppression brutale).

## 7. Tests

| Test | Résultat |
|---|---|
| Build `/account` | ✅ |
| Route `/account/edit` générée | ✅ (`○ /account/edit`) |
| Bouton « Modifier » → `/account/edit` | ✅ (plus `/kyc?mode=…`) |
| `/account/edit` charge le profil (local puis API) | ✅ |
| « Annuler » → `/account` | ✅ |
| **`PATCH /users/:id`** runtime (compte jetable, supprimé après) | ✅ firstName/lastName/phone/city/country **mis à jour** |
| Email non modifiable | ✅ tentative de changement d'email **rejetée** (backend sanitize) |
| « Vérifier mon identité » → `/kyc` | ✅ inchangé |

> Compte de test jetable supprimé après vérification (base non polluée). Un
> compte réel du fondateur (`cossouesteverr@gmail.com`, créé le 2026-07-18 lors de
> la validation visuelle) a été **laissé intact**.

## 8. Ce qui reste à faire

- **Adresse complète** : ajouter un champ dédié nécessiterait une évolution
  entité + DTO backend (hors périmètre) ; à traiter si le produit le requiert.
- **Changement d'email** : volontairement non supporté ici (flux dédié +
  re-vérification à concevoir plus tard).

## 9. Fichiers

**Créé :** `apps/web/src/app/account/edit/page.tsx`.
**Modifiés :** `apps/web/src/app/account/page.tsx` (lien bouton),
`apps/web/src/lib/api.ts` (type `phone?`), `apps/web/src/app/globals.css` (styles
`account-edit-*`).

## 10. Statut

✅ **PHASE 64-D validée.** Édition du profil et vérification d'identité
clairement **séparées** ; bouton « Modifier » corrigé ; page `/account/edit`
fonctionnelle sur l'endpoint existant ; KYC inchangée ; builds verts ; logique
compte unique préservée.
