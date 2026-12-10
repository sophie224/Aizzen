# AIZEN Risk & Compliance

A bilingual (English / ქართული) Enterprise Risk Management web app: risk
register, inherent / residual / target assessment on a configurable 5×5
matrix, controls and the control deficiency register, remediation actions,
risk acceptance, dashboards and reports, plus OU-style user and access
administration and a small public-site CMS.

**Live demo:** https://sophie224.github.io/Aizzen/

> **Phase 1 is a browser-only prototype.** All data lives in the browser's
> `localStorage`, sign-in uses plain-text demo credentials, and the access
> rules run client-side. It is a workflow simulation, not a security
> boundary — never put real personal or business data into it. See
> [`docs/SECURITY-PHASE-1.md`](docs/SECURITY-PHASE-1.md).

## Getting started

Requires Node.js 20.19+ or 22+.

```bash
npm ci
npm run dev        # http://localhost:5173/Aizzen/
```

The dev server starts from the bundled demo dataset. Pick an account from
**Demo accounts** on the sign-in page.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Typecheck and production build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm test` | Unit and component tests (Vitest) |
| `npm run e2e` | Playwright end-to-end tests (own dev server on port 5180) |
| `npm run lint` / `npm run lint:css` | ESLint / Stylelint |
| `npm run typecheck` | `tsc -b` |
| `npm run verify` | Everything above except e2e, in order |

## Configuration

Copy `.env.example` to `.env` to override defaults. Every `VITE_*` value is
compiled into the public bundle, so never put a secret there.

| Variable | Default | Purpose |
|---|---|---|
| `VITE_BASE_PATH` | `/Aizzen/` | URL sub-path the app is served from. Read by `vite.config.ts`, so set it in the shell (`VITE_BASE_PATH=/ npm run build`), not in `.env` |
| `VITE_LOAD_DEMO_DATA` | off | Start an empty browser from the demo dataset in production builds |
| `VITE_STORAGE_ADAPTER` | `local` | `local`, `onPremiseApi` or `awsApi` |
| `VITE_API_BASE_URL` | — | API origin for the API adapters |
| `VITE_FEATURE_CONTROL_REGISTERS` | `on` | `off` hides the Control Registers |

## Deployment

Every push to `design-refactor` runs lint, typecheck and unit tests, then
builds and publishes to GitHub Pages
([`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)). A failing
check stops the deploy.

The same repository can also be deployed on **Vercel**: import it as a
project and keep the defaults. [`vercel.json`](vercel.json) builds the app
at the root path (`VITE_BASE_PATH=/`) with the demo dataset and rewrites
every route to `index.html`, so deep links and page refreshes work.

## Project layout

```
src/app        routes, shell, guards, session
src/features   feature modules (register, risk editor, dashboards, …)
src/domain     pure business logic: risk engine, permissions, BU tree, validation
src/data       repository, localStorage adapter, migration, seed
src/i18n       dictionary and language helpers
src/ui         shared design primitives
e2e            Playwright tests
docs           specification, change requests, security notes
```

[`ARCHITECTURE.md`](ARCHITECTURE.md) describes the design and business rules,
[`PLAN.md`](PLAN.md) the milestones, and [`CLAUDE.md`](CLAUDE.md) the
conventions for contributors.
