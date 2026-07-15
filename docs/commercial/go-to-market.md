# ColiGo — Stratégie de mise sur le marché (Go-to-Market)

> **Document de préparation commerciale.** ColiGo n'est **pas encore lancé** :
> aucun utilisateur réel, aucun revenu réalisé, aucun partenaire signé, aucune
> campagne active. Les chiffres ci-dessous sont des **objectifs et hypothèses**
> à valider, jamais des résultats. Aucune promesse de livraison garantie, de
> conformité douanière automatique ou d'assurance incluse n'est faite.

---

## 1. Vision

Transformer chaque voyage international existant en une opportunité de livraison
encadrée, transparente et vérifiée — au bénéfice des expéditeurs (souvent la
diaspora) comme des voyageurs (revenu complémentaire).

## 2. Proposition de valeur

- **Pour l'expéditeur** : une alternative flexible et suivie pour envoyer un
  colis à l'international, avec vérification d'identité, paiement encadré,
  messagerie liée à la réservation, litiges et support.
- **Pour le voyageur** : rentabiliser une capacité de bagage inutilisée, avec un
  cadre clair (règles d'objets interdits, vérification, paiement encadré).
- **Pour l'écosystème** : plus de transparence qu'un arrangement informel de
  groupe WhatsApp, grâce à la traçabilité (réservation, KYC, suivi, support).

## 3. Problème résolu

L'envoi de colis vers l'Afrique francophone repose largement sur des
arrangements informels (connaissances, groupes communautaires) : peu de
traçabilité, paiements non sécurisés, aucun recours en cas de problème. Côté
transport formel, les coûts et délais sont souvent élevés. ColiGo structure la
mise en relation informelle existante.

## 4. Positionnement

ColiGo est une **marketplace de mise en relation encadrée** entre expéditeurs et
voyageurs. Ce que ColiGo **est** et **n'est pas** :

| ColiGo EST | ColiGo N'EST PAS |
|---|---|
| Une plateforme de mise en relation | Une société de transport / un transporteur |
| Un cadre de confiance (KYC, paiement encadré, litiges, support) | Une garantie de livraison |
| Un outil de transparence et de suivi | Une conformité douanière automatique |
| Une place de marché contrôlée | Une assurance complète incluse |

Les utilisateurs restent responsables de leurs déclarations, du contenu des
colis, de la légalité, de la conformité douanière et du respect des lois
applicables (voir le cadre légal `/legal`).

## 5. Pays MVP et extension

**MVP prioritaire** (corridors diaspora Canada/Europe ↔ Afrique francophone) :
Canada, France, Belgique, Bénin, Sénégal, Cameroun, Côte d'Ivoire.

**Extension progressive envisagée** (non lancée — validation légale et
opérationnelle requise par pays) : Mali, Togo, Burkina Faso, Niger, Guinée.

> Les pays d'extension ne sont **pas** officiellement ouverts. Chaque ouverture
> suppose une vérification réglementaire, douanière et opérationnelle préalable.

## 6. Segments utilisateurs

**Expéditeurs** : diaspora, étudiants internationaux, familles, petits
commerçants, particuliers envoyant des effets personnels, professionnels
envoyant de petits colis non réglementés.

**Voyageurs** : voyageurs fréquents, étudiants internationaux, membres de la
diaspora, professionnels en déplacement, toute personne avec une capacité de
bagage inutilisée.

**Partenaires potentiels** (aucun signé à ce jour) : commerces communautaires,
associations de diaspora, agences de voyage, futurs points relais, créateurs de
contenu communautaires.

## 7. Offre MVP

**Disponible ou prévu dans le MVP** : création de compte, KYC, publication de
colis, publication de trajets, matching, réservation, paiement encadré (Stripe),
wallet / payout, messagerie liée à la réservation, notifications, litiges,
support, back-office admin, documents légaux, règles d'objets interdits,
stockage privé des documents KYC.

**Limites à lever avant lancement réel** :
- assurance : **aucune assurance réelle branchée** — à clarifier/valider ;
- conformité douanière : à vérifier par corridor ;
- stockage Azure privé : **préparé mais à activer** (SDK à installer) ;
- Stripe **live** : à activer après tests et validation ;
- QA manuelle : à exécuter (`docs/qa/critical-paths.md`) ;
- migrations production : à préparer (voir déploiement) ;
- versement voyageur : **traité manuellement** (pas de transfert automatique) ;
- lancement progressif fortement recommandé.

## 8. Modèle économique (cible MVP, à tester)

Modèle tarifaire validé côté produit :

- **Commission ColiGo : 15 %** (prélevée sur le transport).
- **Frais fixes : 4,99 USD** par envoi.
- **Frais au kilo : 6,99 USD / kg** (part transport, revenant au voyageur moins
  la commission).

> Ces prix sont un **modèle cible à tester**, pas une promesse de rentabilité.
> Ils devront être ajustés selon le pays, la concurrence, les coûts réels et
> l'acceptation des utilisateurs. Aucun volume ni revenu n'est garanti.

**Leviers futurs** (non actifs) : commission variable par corridor, abonnement
professionnel, assurance optionnelle (une fois réellement branchée), points
relais, services premium, frais de vérification renforcée si légalement
acceptables.

## 9. Stratégie de lancement (progressive et contrôlée)

**Phase 1 — Pré-lancement fermé.** 20 à 50 testeurs (diaspora Canada ↔ Afrique
francophone), parcours suivis manuellement, support renforcé, aucune promesse
publique excessive.

**Phase 2 — Pilote contrôlé.** 1 à 2 corridors prioritaires (ex. Canada ↔ Bénin,
Canada ↔ Côte d'Ivoire, France ↔ Sénégal), contrôle manuel des réservations,
support fort, collecte de feedback structurée.

**Phase 3 — Lancement public limité.** Campagnes sociales ciblées, créateurs
communautaires, groupes diaspora, page d'attente, acquisition progressive.

**Phase 4 — Expansion.** Nouveaux pays, partenariats, automatisation, assurance
(si branchée), points relais, application mobile.

## 10. Communication et acquisition

**Canaux** : Facebook, Instagram, TikTok, WhatsApp communautaire, groupes
diaspora, LinkedIn (partenariats), bouche-à-oreille, ambassadeurs
communautaires, commerces africains/francophones, campus étudiants.

**Messages clés autorisés :**
- « Transformez chaque voyage en opportunité de livraison. »
- « Envoyez vos colis avec plus de transparence. »
- « Rentabilisez l'espace disponible dans vos bagages. »
- « Une plateforme encadrée : vérification, paiement sécurisé, support, litiges. »

**Formulations interdites** (mensongères ou non tenables) : « livraison
garantie », « 100 % sécurisé », « zéro risque », « douane garantie »,
« assurance incluse » (tant qu'aucune assurance n'est réellement branchée).

## 11. Budget marketing (hypothèses internes à ajuster)

> Montants **hypothétiques**, à recalibrer selon les coûts publicitaires réels
> par pays et les résultats des premières campagnes. Aucun engagement de dépense.

| Poste | Minimal | Pilote | Accélération |
|---|---|---|---|
| Publicité réseaux sociaux | faible | moyen | élevé |
| Création de visuels | interne | mixte | prestataire |
| Micro-influenceurs | 0–2 | 3–5 | 6+ |
| Contenu vidéo court | interne | mixte | dédié |
| Gestion communautaire | temps partiel | dédié | équipe |
| Support utilisateur | fondateur | renforcé | équipe |
| Tests A/B | basiques | structurés | continus |
| Marge imprévus | ~15 % | ~15 % | ~15 % |

L'objectif du budget minimal est d'apprendre (corridors, messages, CAC) avant
d'investir. La priorité n'est pas le volume mais la **qualité des premiers
parcours** et la confiance.

## 12. Confiance et sécurité (arguments réels)

Éléments de confiance **réellement présents** : vérification d'identité (KYC),
profils utilisateurs, messagerie liée à la réservation, paiement encadré,
libération progressive des fonds, gestion des litiges, support, règles d'objets
interdits, back-office admin, journaux d'audit, rétention/suppression des
fichiers sensibles, stockage privé des documents KYC.

**À dire honnêtement :**
- le KYC réduit le risque mais ne le supprime pas ;
- ColiGo peut refuser, suspendre ou signaler un compte ou un colis suspect ;
- expéditeur et voyageur doivent respecter les lois des pays concernés ;
- le voyageur doit refuser tout colis douteux ;
- le support peut bloquer ou suspendre en cas d'abus.

## 13. Indicateurs de suivi (objectifs à mesurer, non réalisés)

**Acquisition** : visiteurs, inscriptions, coût par inscription (CAC), taux
d'activation, source d'acquisition.

**Marketplace** : colis publiés, trajets publiés, taux de matching, réservations
créées / payées / complétées, équilibre expéditeurs/voyageurs par corridor.

**Confiance** : KYC soumis / approuvés, litiges ouverts / résolus, tickets
support, remboursements, signalements, temps de réponse support.

**Finance** : volume brut, commission encaissée, frais, payouts `PAYABLE` vs
`PAID`, remboursements. (Rappel : `PAYABLE` ≠ payé ; aucun virement automatique.)

> Aucun de ces indicateurs n'a de valeur réalisée à ce stade : ce sont les
> mesures à instrumenter dès le pré-lancement.

## 14. Risques commerciaux et mitigations

| Risque | Mitigation réaliste |
|---|---|
| Réglementation transport / douane | Positionnement « mise en relation », responsabilité utilisateur, validation par corridor, cadre légal `/legal` |
| Confiance utilisateur faible au début | Pré-lancement fermé, support fort, corridors ciblés diaspora |
| Fraude | KYC, journaux d'audit, suspension de compte, modération messages |
| Objets interdits | Règles claires, refus voyageur, signalement, contrôle admin |
| Litiges | Workflow litige encadré, décision admin, remboursement/versement contrôlés |
| Responsabilité | Limitation de responsabilité, positionnement non-transporteur, validation juridique |
| Liquidité marketplace (poule/œuf) | Amorcer par corridor, recruter voyageurs et expéditeurs en parallèle |
| Acquisition coûteuse | Canaux communautaires organiques d'abord, mesure du CAC avant scale |
| Déséquilibre expéditeurs/voyageurs | Suivi par corridor, incitations ciblées côté rare |
| Paiements / payouts | Paiement encadré, versement manuel contrôlé, pas de faux « payé » |
| Support opérationnel | Procédures documentées, back-office admin, priorisation |
| Différences entre pays | Ouverture progressive, validation légale/douanière par pays |

## 15. Checklist pré-lancement commercial (synthèse)

Voir `docs/commercial/launch-checklist.md` pour la version actionnable. Aucun
élément ne doit être marqué « fait » tant qu'il ne l'est pas réellement.

---

*Documents liés : cadre légal (`/legal`), QA (`docs/qa/critical-paths.md`),
déploiement (`docs/deployment/technical-deployment.md`).*
