# ColiGo — PHASE 64-C : refonte UI/UX web ciblée (Accueil + Mon espace)

**Date :** 2026-07-18
**Nature :** refonte visuelle **ciblée** de 2 pages web (Accueil, Mon espace) +
nav utilisateur. **Aucun backend métier modifié, aucune règle
paiement/payout/refund touchée, logique compte unique préservée.**
**Builds :** web ✅ · backend ✅ · admin ✅.

---

## 1. Objectif

Rendu plus **premium / moderne / clair** des deux pages web principales, sans
refonte globale ni changement de logique, en conservant strictement le modèle
**compte unique** (PHASE 64-B).

## 2. Décisions fondateur appliquées

| Décision | Appliquée |
|---|---|
| Accueil : « Je suis un expéditeur » → **« Voyageur - Expéditeur »** (badge relationnel marketplace, pas un type de compte) | ✅ |
| Accueil : garder les 2 CTA « Envoyer un colis » (principal) + « Publier un trajet » | ✅ |
| Mon espace : menu = Accueil, Mon espace, Mes colis, Mes trajets, Portefeuille, Messages | ✅ (+ notifications) |
| Mon espace : **retirer** le badge « Espace ColiGo » | ✅ |
| Mon espace : **refaire complètement** le bloc « Actions rapides » | ✅ |

## 3. Pages / fichiers modifiés

| Fichier | Rôle |
|---|---|
| `apps/web/src/app/page.tsx` | Accueil : badge relationnel, nettoyage rôle |
| `apps/web/src/app/account/page.tsx` | Mon espace : badge retiré, bloc actions refait, état vide enrichi, icône `wallet` |
| `apps/web/src/app/components/AppNavbar.tsx` | Menu **inconditionnel** (compte unique) |
| `apps/web/src/app/login/page.tsx` | Texte « compte ColiGo » |
| `apps/web/src/app/globals.css` | Styles premium (account-do-*, home polish, nav) |

## 4. Changements — page d'accueil

- **Badge relationnel** : `roleBadgeLabel` est désormais **toujours**
  « Voyageur - Expéditeur » / « Traveler - Sender » (relation marketplace,
  affichée dans le mockup hero). Suppression de « Je suis un voyageur/expéditeur »
  et de toute la machinerie de rôle (`activeRole`, imports associés).
- **CTA** : « Envoyer un colis » reste le **CTA principal** (bouton plein blanc),
  « Publier un trajet » en secondaire (contour) ; boutons plus élégants (rayon,
  hover, transitions).
- **Hero** : respiration et hiérarchie améliorées ; badge relationnel avec ombre
  premium.
- **« Comment ColiGo fonctionne »** : cartes moins tassées (gap 64→24px), titres
  plus lisibles, hover premium.
- **Confiance / pays** : plus d'air (gaps), pills pays avec hover ; **aucun pays
  supprimé**.
- **CTA final** : padding et typographie premium ; liens inchangés.

## 5. Changements — Mon espace

- **Badge « Espace ColiGo » supprimé.**
- **Menu (AppNavbar)** : **identique pour tous** (fin du branchement par rôle qui
  masquait « Mes colis » aux voyageurs et « Mes trajets »/« Portefeuille » aux
  expéditeurs) → Accueil · Mon espace · Mes colis · Mes trajets · Portefeuille ·
  Messages · (Notifications, icône) · Déconnexion à droite. Nav plus lisible
  (espacement, souligné actif).
- **Bloc « Actions rapides » entièrement refait** :
  - Titre : **« Que voulez-vous faire aujourd'hui ? »**
  - **2 grandes actions principales** (cartes colorées) :
    - *Envoyer un colis* — « Créez une demande d'envoi et trouvez un voyageur
      disponible. » — CTA **Commencer**.
    - *Publier un trajet* — « Ajoutez votre trajet et indiquez l'espace
      disponible. » — CTA **Publier**.
  - **Rubans secondaires** : Mes colis · Mes trajets · Mes réservations ·
    Portefeuille.
  - Rendu plus large, plus aéré, structure en grandes cartes + rubans (fini les
    petites cartes tassées).
- **État vide « Activité récente »** enrichi : message utile + **CTA** (Envoyer un
  colis / Publier un trajet) au lieu d'un bloc abandonné.
- **Badge d'identité** conservé (état KYC : « Identité vérifiée / en attente / non
  vérifiée »), intégré dans la bannière profil.
- Sections sécurité / cadre légal : **conservées** (déconnexion / suppression de
  compte intactes).

## 6. Traces supprimées

Recherche finale sur `apps/web/src` (hors `*.backup*` et commentaires de code) :
**0** occurrence de « Je suis un expéditeur/voyageur », « compte
expéditeur/voyageur », « Espace ColiGo » (badge), « Espace voyageur/expéditeur »,
« réservé aux voyageurs/expéditeurs », « sender/traveler account », « ColiGo
space ». Corps de texte « votre espace ColiGo » reformulé en « votre compte
ColiGo ». Seul « Voyageur - Expéditeur » (badge relationnel validé) subsiste.

## 7. Limites restantes

- Fichiers `*.backup*` du web (historiques) non modifiés — non actifs, hors build.
- Classes CSS `account-quick-*` (ancien bloc) laissées en place (inoffensives, non
  utilisées) ; nettoyage cosmétique possible plus tard.
- Refonte volontairement **ciblée** (Accueil + Mon espace) ; les autres pages ne
  sont pas retouchées (hors périmètre).

## 8. Tests / builds

- **Builds** : web ✅ · backend ✅ · admin ✅.
- **Non-régression** : aucun changement backend/paiement/webhook/KYC ; logique
  compte unique (PHASE 64-B) préservée ; nav rend désormais **toutes** les
  destinations à tout compte.
- Vérification visuelle finale : à la charge du fondateur (rendu premium).

## 9. Impact Flutter

Le modèle reste **compte unique** : un seul compte, deux actions principales
(Envoyer un colis / Publier un trajet), menu identique pour tous. Le mobile peut
reprendre cette hiérarchie (2 grandes actions + rubans secondaires) et le badge
relationnel « Voyageur - Expéditeur » comme illustration marketplace.

## 10. Statut

✅ **PHASE 64-C validée.** Accueil et Mon espace refondus (rendu premium, badge
relationnel, menu complet compte unique, bloc actions refait), sans casser la
logique ni le backend. Builds verts.

---

## 11. Ajustements finaux — PHASE 64-C-FIX (avant commit)

Dernières décisions fondateur appliquées sur **Mon espace** (fichiers :
`account/page.tsx`, `globals.css`) :

1. **Titre du bloc** : « Que voulez-vous faire aujourd'hui ? » →
   **« Vos actions principales »** (plus sobre, moins gras : `font-weight` 850→650,
   taille réduite).
2. **Deux grandes actions** = recherche/matching (pas des types de comptes) :
   - **Trouver des voyageurs** — « Consultez les trajets disponibles pour
     transporter votre colis. » — CTA **Rechercher** → `/travelers`.
   - **Trouver des expéditeurs** — « Trouvez des colis compatibles avec vos
     trajets. » — CTA **Explorer** → `/senders`.
3. **Rubans secondaires** (4) : **Envoyer un colis** (`/parcels/new`) · **Publier
   un trajet** (`/trips/new`) · **Mes réservations** (`/bookings`) · **Portefeuille**
   (`/wallet`).
4. **Bas de page unifié** : « Cadre légal ColiGo » et « Compte et sécurité »
   refaits en **paire de cartes premium cohérentes** (`account-footer-card` —
   mêmes rayons, bordures, paddings, titres, alignement) :
   - **Cadre légal et confidentialité** — « Consultez les conditions
     d'utilisation, la politique de confidentialité et les règles de sécurité de
     la plateforme. » — bouton **Consulter les documents** (`/legal`).
   - **Compte et sécurité** — « Gérez votre session et les actions sensibles de
     votre compte. » — boutons **Se déconnecter** et **Supprimer mon compte**
     (danger, séparé).

**Recherche finale** : « Que voulez-vous faire aujourd'hui », « compte
expéditeur/voyageur », « Je suis un expéditeur/voyageur » → **0** occurrence.
Logique compte unique préservée. Builds web/backend/admin ✅.

✅ **PHASE 64-C-FIX validée.**
