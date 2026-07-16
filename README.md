# ColiGo

**Slogan:** Transformez chaque voyage en opportunité de livraison.

ColiGo est une marketplace contrôlée permettant à des voyageurs de transporter des colis pour des particuliers lors de voyages internationaux.

## Pays MVP
Canada, France, Belgique, Bénin, Sénégal, Cameroun, Côte d'Ivoire.

## Stack officielle
- Mobile: Flutter
- Web utilisateur: Next.js
- Dashboard admin: Next.js
- Backend: NestJS
- Base de données: PostgreSQL
- Paiement: Stripe Connect
- Cartographie: Mapbox
- IA: OpenAI
- Cloud cible: Microsoft Azure

## Structure
```txt
coligo/
  apps/
    mobile/
    web/
    admin/
    backend/
      api/
  packages/
    shared/
    ui/
    config/
  docs/
```

## Démarrage rapide
```bash
cp .env.example .env
docker compose up -d
pnpm install
pnpm --filter @coligo/backend-api start:dev
pnpm --filter @coligo/web dev
pnpm --filter @coligo/admin dev
```

Pour Flutter:
```bash
cd apps/mobile
flutter pub get
flutter run
```

## Commercialisation / lancement
ColiGo n'est pas encore lancé (aucun utilisateur ni revenu réel). Préparation :
- [Stratégie go-to-market](docs/commercial/go-to-market.md)
- [Argumentaires commerciaux](docs/commercial/sales-pitch.md)
- [Checklist pré-lancement](docs/commercial/launch-checklist.md)
- [Déploiement technique](docs/deployment/technical-deployment.md)
- [Checklist QA](docs/qa/critical-paths.md)
- [Rapport de QA manuelle (PHASE 50-1)](docs/qa/manual-qa-run.md)
- [Contrat API mobile (PHASE 50-1)](docs/mobile/mobile-api-contract.md)

## Statut
Base professionnelle initiale générée pour itération MVP: architecture, modules, écrans statiques, documentation et configuration locale.
