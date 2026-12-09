# Ostéopathie & Coaching du Sport

Website built for a real client — Emmanuel Krieger, osteopath and sports coach. Live in production, with a separate demo environment and continuous deployment.

![Home page of osteo-et-coaching-du-sport.com](docs/apercu-accueil.jpg)

🌐 **[osteo-et-coaching-du-sport.com](https://osteo-et-coaching-du-sport.com)** · demo: [demonstration.osteo-et-coaching-du-sport.com](https://demonstration.osteo-et-coaching-du-sport.com)

## About the project

Started as a vanilla HTML/CSS one-pager, then migrated to React to get real animation control and a multi-page structure for the sections the client wanted to add. The design brief was a dynamic, glassmorphism-flavoured look that still loads fast on mobile.

Design specs and migration plans live in [`docs/`](docs/).

## Stack

**Frontend** — React 18 · Vite · React Router · Tailwind CSS · Framer Motion
**Backend** — Supabase (Postgres, Auth)
**Hosting** — Netlify, with branch deploys (`master` → production, `demonstration` → demo)
**Tests** — Vitest

## Getting started

```bash
npm install
cp .env.example .env     # Supabase URL + publishable key
npm run dev
```

```bash
npm run build            # production build into dist/
npm test                 # unit tests
```
