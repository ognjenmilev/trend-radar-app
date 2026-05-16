# Trend Radar

A self-serve "what's trending right now?" monitor. You tell it the topics you
care about; it watches RSS feeds, subreddits, and per-topic news searches around
the clock, groups near-duplicate headlines into single stories, and pushes an
alert the moment a story picks up momentum across multiple outlets.

**Live demo:** https://trend-radar-ukisai-production.up.railway.app
_(sign-up required — the app is multi-user with per-account data isolation)_

---

## Screenshots

**Alerts dashboard** — trending stories grouped into Hot / Rising, with a
velocity score per story.

![Alerts dashboard](docs/screenshots/dashboard.png)

| Topics — a 1–5 alert-level dial per topic | AI chat over the last 24h of news |
|---|---|
| ![Topics](docs/screenshots/topics.png) | ![AI chat](docs/screenshots/chat.png) |

| Sources — RSS / Reddit / news feeds | Content channels — generate social posts |
|---|---|
| ![Sources](docs/screenshots/sources.png) | ![Content channels](docs/screenshots/content.png) |

---

## What it does

- **Ingests** headlines every 15 minutes from three source types — generic RSS,
  Reddit hot posts, and per-topic Google News searches.
- **Clusters** near-duplicate headlines (same story, different outlets) into a
  single story using fuzzy string matching plus a token-overlap merge pass.
- **Detects** when a story crosses a velocity threshold for one of your topics
  (e.g. 3 distinct sources within 3 hours) — the threshold scales with a 1–5
  alert-level dial per topic.
- **Alerts** you over email (Resend) and/or Slack, and sends a once-a-day digest.
- **AI source discovery** — add a topic and an LLM finds relevant feeds for it
  automatically, validates them, and wires them in.
- **AI chat & post generation** — ask questions about the last 24h of news, or
  generate ready-to-post social content from a trending story for a content
  channel you define.

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, React 19) |
| Language | TypeScript |
| Database | SQLite via `better-sqlite3` (WAL mode) |
| Auth | Clerk — multi-user, per-account data isolation |
| Background jobs | `node-cron`, started in-process via Next.js instrumentation |
| LLM | OpenRouter (chat, post generation, source discovery) with model fallback |
| Email | Resend (alerts + daily HTML digest) |
| UI | Tailwind v4, Radix UI, lucide-react |
| Hosting | Railway (single service, persistent volume for SQLite) |
| Tests | Vitest |

## Architecture

The whole thing runs as **one Railway service** — the Next.js server and the
cron worker share a single Node process. The cron loop is registered through
Next.js's `instrumentation.ts` so it boots with the server in production.

```
                  ┌─────────────── cron (every 15 min) ───────────────┐
                  │                                                    │
  RSS / Reddit ──▶ ingest ──▶ cluster ──▶ detect ──▶ send alerts ──▶ email / Slack
  Google News      (dedupe)   (fuzzy +    (velocity
                               token       threshold
                               merge)      per topic)

  Next.js dashboard  ◀── reads / writes ──▶  SQLite (14 tables, single file)
       │
       └── ~24 REST API routes · Clerk-gated · per-user rows

  LLM features (chat · post generation · source discovery)  ──▶  OpenRouter
```

- **Ingestion → alert pipeline** runs in five stages, each independently
  runnable. Deduplication is handled at the database layer (`INSERT OR IGNORE`
  on a unique URL), so re-runs are free.
- **Clustering** is two-pass: a fuzzy `token_sort_ratio` assignment, then a
  Dice-coefficient merge that catches the case where two outlets write entirely
  different sentences about the same event.
- **Rate limiting** is tracked in the database with hourly buckets — chat,
  topic creation, and rediscovery each have per-user caps.
- **Uptime** is kept warm by an external health-check ping against
  `/api/health` so the cron loop never goes idle.

## Data model

14 SQLite tables covering sources, ingested items, clusters, topics, alerts,
per-user settings, content channels & skills, chat sessions, and AI usage
counters. Schema lives in [`db/schema.sql`](db/schema.sql); migrations run
idempotently on every boot from [`db/setup.ts`](db/setup.ts).

## Running locally

```bash
npm install
npx tsx db/setup.ts          # create tables + seed default topics
npx tsx db/seed-sources.ts   # load starter RSS feeds
npx tsx db/seed-reddit.ts    # load starter Reddit sources
npm run pipeline             # one-shot: ingest → cluster → detect → alert
npm run dev                  # Next.js dev server
npm run cron                 # optional: long-running 15-min loop + daily digest
```

Copy `.env.example` to `.env.local` and fill in the keys. Clerk and OpenRouter
are required; Resend and Slack are optional (missing credentials just skip that
delivery channel).

## Project layout

```
db/        SQLite schema, setup/migration, seed scripts
scripts/   Pipeline stages, cron entrypoint, maintenance scripts
src/app/   Dashboard pages + ~24 REST API routes
src/lib/   DB singleton, LLM adapters, discovery, rate limiting
```

See [`DESIGN.md`](DESIGN.md) for the full design write-up.
