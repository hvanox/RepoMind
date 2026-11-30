# Aurora

A small billing dashboard used as the RepoMind demo repository. Aurora is deliberately imperfect: it contains a few realistic security mistakes so the risk scan has something true to report.

## Stack

- Next.js App Router and React
- TypeScript
- Stripe for subscriptions
- PostgreSQL through a thin query helper

## Run

```bash
npm install
npm run dev
```

Set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` and `DATABASE_URL` before starting.

## Layout

- `src/app` — pages and route handlers
- `src/components` — dashboard UI
- `src/lib` — auth, database, Stripe and formatting helpers
- `src/types` — shared billing types
