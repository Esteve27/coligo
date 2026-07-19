# ColiGo — PHASE 64-G-FIX : profil public compte unique (trajets ET colis)

**Date :** 2026-07-19
**Nature :** correction de la dernière limite documentée en PHASE 64-G — le profil
public affichait l'activité selon l'ancien rôle. **Aucun backend modifié, aucun
nouvel endpoint.**
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Problème initial

`/users/[id]/public` choisissait d'afficher **soit** les trajets **soit** les
colis d'un utilisateur selon `profile.role` (`traveler` → trajets, sinon →
colis). Avec le modèle **compte unique**, un même membre peut publier des trajets
**et** envoyer des colis : l'ancienne logique masquait la moitié de l'activité.

## 2. Décision produit

Afficher **les deux** activités publiques pour **tout** profil, sans dépendre de
`profile.role` :
1. **Trajets publiés** ;
2. **Colis publiés**.

## 3. Correction appliquée

`apps/web/src/app/users/[id]/public/page.tsx` :

- **Carte « Activité publique »** : compteur **combiné** (`userTrips.length +
  userParcels.length` publications), au lieu d'un compteur choisi par rôle.
- **Panneau d'activité** : remplacé par **deux sous-blocs empilés** (mêmes
  composants existants `public-profile-section-header` + `public-activity-list`),
  chacun avec son en-tête, son compteur et son état vide :
  - « Trajets publiés » / « Published trips ».
  - « Colis publiés » / « Published parcels ».
- **`profile.role` supprimé** de toute la logique d'affichage de l'activité (plus
  aucune branche de rôle).

`apps/web/src/app/globals.css` : petit ajout `.public-profile-activity-block`
(grid + séparateur discret entre les deux sous-blocs). Aucune refonte.

## 4. Sections affichées (pour tous les profils)

| Section | Vide (FR) | Vide (EN) |
|---|---|---|
| Trajets publiés | « Aucun trajet public pour le moment. » | « No public trips yet. » |
| Colis publiés | « Aucun colis public pour le moment. » | « No public parcels yet. » |

## 5. Endpoints utilisés

**Aucun nouvel endpoint.** Les données étaient **déjà chargées** par la page :
- `GET /trips` → filtré par `trip.traveler.id === userId` (`userTrips`) ;
- `GET /parcels` → filtré par `parcel.sender.id === userId` (`userParcels`).

Les deux `useMemo` existants sont réutilisés. **Aucun appel backend ajouté,
aucun backend modifié.**

## 6. Compte unique

- Badge du profil : **« Membre ColiGo » / « ColiGo member »** (neutre, conservé de
  PHASE 64-G).
- Score de confiance conservé.
- Activité = **trajets + colis** (les deux).
- **Aucun** « Voyageur » / « Expéditeur » / « compte voyageur/expéditeur » /
  « sender/traveler account » comme type de compte. (« Voir les voyageurs / les
  expéditeurs » = CTAs marketplace validés, conservés.)

## 7. Tests

| Test | Résultat |
|---|---|
| `/users/[id]/public` compile (build prod) | ✅ (`ƒ /users/[id]/public`) |
| `profile.role` dans la logique d'activité | **0** (supprimé) ✅ |
| Deux sections (Trajets + Colis) toujours présentes | ✅ |
| États vides trajets/colis | ✅ (textes demandés) |
| Termes deux-comptes réintroduits | **0** ✅ |
| Badge neutre « Membre ColiGo » | ✅ conservé |

> **Note environnement** : le serveur `next dev` sur `:3000` renvoie des **500
> transitoires** sur les pages recompilées après un `pnpm build` lancé pendant
> qu'il tourne (le build écrase `.next`). Ce comportement touche aussi la page
> **`/wallet` inchangée/committée** → c'est un **artefact d'environnement connu**,
> pas un défaut du code. La vérification autoritative est le **build de
> production** (web ✅). Un `pnpm dev:web` relancé rétablit l'affichage.

## 8. Builds

web ✅ · backend ✅ · admin ✅.

## 9. Limites restantes

- Les listes d'activité restent limitées à **5 éléments** chacune (`.slice(0, 5)`,
  comportement existant conservé).
- Rendu visuel final : validation par le fondateur (après redémarrage du serveur
  dev pour éviter l'artefact `.next`).

## 10. Statut

✅ **PHASE 64-G-FIX validée.** Le profil public affiche désormais **trajets ET
colis** pour tout membre, sans dépendance à `profile.role`, badge neutre conservé,
aucun terme deux-comptes, aucun backend touché, builds verts. **Dernière limite
de PHASE 64-G levée.**
