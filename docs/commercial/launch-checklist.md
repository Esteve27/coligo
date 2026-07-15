# ColiGo — Checklist pré-lancement commercial

> Version actionnable. **Aucun élément n'est marqué « fait » tant qu'il ne l'est
> pas réellement.** Statut : `[ ]` à faire · `[~]` en cours · `[x]` fait.
> Bloquant = empêche un lancement public réel.

---

## Technique

| # | Élément | Responsable | Priorité | Bloquant | Statut |
|---|---|---|---|---|---|
| T1 | Builds backend / web / admin OK | Tech | Haute | Oui | [ ] |
| T2 | Déploiement staging fonctionnel | Tech | Haute | Oui | [ ] |
| T3 | `GET /api/v1/health` répond `ok` | Tech | Haute | Oui | [ ] |
| T4 | PostgreSQL production + sauvegardes | Tech | Haute | Oui | [ ] |
| T5 | Variables d'environnement prod renseignées | Tech | Haute | Oui | [ ] |
| T6 | Migration schéma prod appliquée (storageProvider, enums audit) | Tech | Haute | Oui | [ ] |
| T7 | Stockage privé KYC activé (Azure, conteneur privé) | Tech | Haute | Oui | [ ] |
| T8 | Emails réels configurés (provider + clé) | Tech | Moyenne | Non | [ ] |
| T9 | Stripe test validé, webhook branché | Tech | Haute | Oui | [ ] |
| T10 | Logs sans secrets + monitoring | Tech | Moyenne | Non | [ ] |

## Produit / QA (`docs/qa/critical-paths.md`)

| # | Élément | Responsable | Priorité | Bloquant | Statut |
|---|---|---|---|---|---|
| P1 | Parcours colis (création/liste/détail/ownership) | Produit | Haute | Oui | [ ] |
| P2 | Parcours trajet | Produit | Haute | Oui | [ ] |
| P3 | Matching (poids éliminatoire, pays, capacité) | Produit | Haute | Oui | [ ] |
| P4 | Réservation | Produit | Haute | Oui | [ ] |
| P5 | Paiement / wallet / payout | Produit | Haute | Oui | [ ] |
| P6 | KYC (upload / lecture / review) | Produit | Haute | Oui | [ ] |
| P7 | Litige (ouverture / décision) | Produit | Haute | Oui | [ ] |
| P8 | Support (ticket / réponse / statut) | Produit | Moyenne | Non | [ ] |
| P9 | Admin (16 pages, actions, confirmations) | Produit | Haute | Oui | [ ] |

## Juridique

| # | Élément | Responsable | Priorité | Bloquant | Statut |
|---|---|---|---|---|---|
| J1 | Conditions d'utilisation relues par un juriste | Légal | Haute | Oui | [ ] |
| J2 | Politique de confidentialité relue | Légal | Haute | Oui | [ ] |
| J3 | Liste des objets interdits validée | Légal | Haute | Oui | [ ] |
| J4 | Pays MVP validés (légal + douane) | Légal | Haute | Oui | [ ] |
| J5 | Règles douanières vérifiées par corridor | Légal | Haute | Oui | [ ] |
| J6 | Statut assurance clarifié (aucune branchée aujourd'hui) | Légal | Haute | Oui | [ ] |

## Opérations

| # | Élément | Responsable | Priorité | Bloquant | Statut |
|---|---|---|---|---|---|
| O1 | Support prêt (canaux, délais) | Ops | Haute | Oui | [ ] |
| O2 | Procédure litige documentée | Ops | Haute | Oui | [ ] |
| O3 | Procédure KYC (revue, refus, re-soumission) | Ops | Haute | Oui | [ ] |
| O4 | Procédure remboursement | Ops | Haute | Oui | [ ] |
| O5 | Procédure suspension de compte | Ops | Moyenne | Non | [ ] |
| O6 | Guide admin | Ops | Moyenne | Non | [ ] |
| O7 | Procédure versement voyageur (manuel) | Ops | Haute | Oui | [ ] |

## Marketing

| # | Élément | Responsable | Priorité | Bloquant | Statut |
|---|---|---|---|---|---|
| M1 | Page de lancement / d'attente | Marketing | Haute | Non | [ ] |
| M2 | Visuels de base | Marketing | Moyenne | Non | [ ] |
| M3 | Scripts vidéos courts | Marketing | Basse | Non | [ ] |
| M4 | Audiences par corridor définies | Marketing | Moyenne | Non | [ ] |
| M5 | Budget cadré (hypothèses) | Marketing | Moyenne | Non | [ ] |
| M6 | Calendrier de lancement progressif | Marketing | Moyenne | Non | [ ] |
| M7 | Tracking / analytics d'acquisition | Marketing | Moyenne | Non | [ ] |
| M8 | Messages relus (aucune promesse excessive) | Marketing | Haute | Oui | [ ] |

---

## Règle de décision

Un **lancement public** n'est envisageable qu'une fois **tous les éléments
bloquants** validés. Un **pré-lancement fermé** (Phase 1, 20–50 testeurs) peut
démarrer plus tôt, à condition que T1–T7, P1–P7 et J1–J6 soient au minimum
couverts et que le support (O1–O4, O7) soit opérationnel.
