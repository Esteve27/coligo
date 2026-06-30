# Architecture ColiGo

## Principes
- Marketplace contrôlée: validation KYC, contrôle des colis, escrow MVP, litiges admin.
- Monorepo: partage types, design tokens et configuration.
- Modularité backend: chaque domaine métier possède son module NestJS.
- Commercialisation: séparation web utilisateur, admin, mobile et API.

## Domaines MVP
Auth, Users, KYC, Trips, Parcels, Matching, Bookings, Payments, Wallets, Messaging, Reviews, Disputes, Insurance, Notifications, Admin, Analytics, AI, SafeScan.

## Paiement MVP
- Frais fixe: 4,99 USD
- Commission plateforme: 15 %
- Commission poids: 6,99 USD/kg
- Escrow simulé: fonds bloqués jusqu'à livraison validée + délai anti-fraude de 24 h.

## Matching MVP
Score sur 100 basé sur origine/destination, dates, poids disponible et catégories acceptées.
