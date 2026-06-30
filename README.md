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

## Statut
Base professionnelle initiale générée pour itération MVP: architecture, modules, écrans statiques, documentation et configuration locale.
