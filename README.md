# FrivLegion Front

Web client of **FrivLegion**, an arcade of browser minigames: players browse the catalog, play in the browser, climb each game's leaderboard and keep their progress. Built with Next.js (App Router) on top of the [FrivLegion API](https://github.com/UdL-EPS-SoftArch/frivlegion-api) (Spring Data REST, HAL+JSON, JWT).

[![Open Issues](https://img.shields.io/github/issues-raw/UdL-EPS-SoftArch/frivlegion-front?logo=github)](https://github.com/UdL-EPS-SoftArch/frivlegion-front/issues)
[![CI/CD](https://github.com/UdL-EPS-SoftArch/frivlegion-front/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/UdL-EPS-SoftArch/frivlegion-front/actions/workflows/ci-cd.yml)
[![Cucumber Reports](https://img.shields.io/badge/cucumber-reports-brightgreen)](https://UdL-EPS-SoftArch.github.io/frivlegion-front/reports/results.html)

## Vision

**For** casual players
**who** want quick games they can play in the browser without installing anything
**the project** is an online arcade
**that** offers a catalog of minigames with leaderboards, saved progress and a player profile
**Unlike** scattered single-game sites, FrivLegion keeps every game, score and saved state in one account.

## Features

- **Catalog** (`/`): game grid with search by title and category filter.
- **Game player** (`/games/{id}`): runs the minigame in an iframe; scores and saved states travel to the API through a `postMessage` SDK (`public/minigames/frivlegion-sdk.js`).
- **Leaderboard**: Top 10 per game, highlighting the logged-in player.
- **Profile** (`/profile`): recently played games, personal bests, account settings.
- **Accounts**: register, log in (JWT), admin-only user list.

## Environment variables

Copy `.env.example` to `.env.local`:

| Variable | Used by | Required | Description |
|---|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Browser (and server) | **Yes, in production builds** | Public URL of the FrivLegion API. Inlined into the bundle at **build** time, so set it before `npm run build`. |
| `API_BASE_URL` | Next.js server only | No | URL the server uses to reach the API (e.g. an internal address). Defaults to `NEXT_PUBLIC_API_BASE_URL`. |

In development (`npm run dev`) both fall back to `http://localhost:8080`. A production build without `NEXT_PUBLIC_API_BASE_URL` fails at startup instead of silently pointing at localhost.

| Environment | `NEXT_PUBLIC_API_BASE_URL` |
|---|---|
| Local / CI | `http://localhost:8080` |
| Production (Vercel) | `https://frivlegion.fly.dev` (repository variable `PRODUCTION_API_URL`) |

## Running locally

1. **Start the API** from a checkout of [`frivlegion-api`](https://github.com/UdL-EPS-SoftArch/frivlegion-api) with **Java 21** (newer JDKs cannot compile its Lombok version). The `dev` profile uses an in-memory H2 database and seeds the users `player` and `admin` (password `password`):

   ```bash
   SPRING_PROFILES_ACTIVE=dev mvn spring-boot:run
   ```

2. **Load the game catalog.** The `dev` profile does not create the games (they come from a Flyway migration, and the `dev` profile turns Flyway off), so load them through the admin API:

   ```bash
   npm install
   npm run seed:catalog
   ```

3. **Start the front** and open <http://localhost:3000>:

   ```bash
   npm run dev
   ```

## Tests

| Command | What it does |
|---|---|
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript (`tsc --noEmit`) |
| `npm run test:unit` | Unit tests with Node's built-in runner (`tests/unit/*.test.mjs`); no API or browser needed |
| `npm run build` | Production build |
| `npm run test:e2e` | Cucumber + Playwright E2E suite (`tests/e2e/*.feature`); needs the API (with the catalog loaded) on `:8080` and the front on `:3000` |
| `npm run test:e2e:ci` | Same suite with compact output |

First time only: `npx playwright install chromium`. Reports go to `playwright-report/results.html`.

## CI/CD

[`.github/workflows/ci-cd.yml`](.github/workflows/ci-cd.yml) runs on every push and pull request to `dev` and `main`:

1. Lint, type check and unit tests.
2. Check out and build the FrivLegion API (branch `dev`, or the repository variable `API_REF`), start it with the `dev` profile and load the catalog.
3. Build and start the front, then run the whole E2E suite. The report is uploaded as an artifact.

On a push to `main`, when the build passes:

- **Vercel**: production deployment, built with `NEXT_PUBLIC_API_BASE_URL` set to the production API. It needs the repository secrets `VERCEL_TOKEN`, `VERCEL_ORG_ID` and `VERCEL_PROJECT_ID`; without them the step is skipped with a warning.
- **GitHub Pages**: publishes the Cucumber report.

## AI-assisted Spec-Driven Development (SDD)

The repository ships agent instructions (`AGENTS.md`, `CONVENTIONS.md`) and skills (`skills/`) for spec-driven development; see **[AI_DEVELOPMENT_GUIDE.md](AI_DEVELOPMENT_GUIDE.md)**.

- **`skills/sdd-feature-designer/SKILL.md`**: draft concise Cucumber E2E `.feature` specs in `tests/e2e/`.
- **`skills/sdd-cucumber-steps/SKILL.md`**: implement Cucumber + Playwright step definitions in `tests/e2e/steps/*.steps.ts`.
- **`skills/nextjs-hal-api/SKILL.md`**: create TypeScript HAL entity types (`src/types/`) and Spring Data REST services (`src/api/`).
- **`skills/nextjs-ui-pages/SKILL.md`**: create App Router pages and `react-hook-form` + shadcn/ui forms (`src/app/`).
- **`skills/sdd-bdd-verifier/SKILL.md`**: run `npm run test:e2e:ci` and `npm run build` and diagnose failures.
