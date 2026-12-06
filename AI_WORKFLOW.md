# AI Workflow Note

## Tools used

- **Devin / SWE agent (primary)** — designed and wrote the majority of the codebase end to end: schema, API routes, Tiptap editor wiring, the entire custom CSS design system, tests, and this documentation.
- Prompting style: high-level product goals + explicit constraints (timebox, "no fake functionality", premium UI), then iterative review-and-fix cycles rather than one-shot generation.

## Where AI materially sped things up

- **Design system iteration** — three full UI passes (basic → dark sidebar → workspace sections) in a fraction of hand-coded time, including icons hand-drawn as inline SVG.
- **Boilerplate** — CRUD routes, session handling, dual-store (file/Postgres) parity functions.
- **Converter utilities** — `textToHtml` / `htmlToMarkdown` regex pipelines and their unit tests.
- **Seeded demo content** — the welcome doc that doubles as reviewer onboarding.

## What AI generated that I changed or rejected

- **Multi-statement SQL bootstrap** — AI's first pass ran `schema.sql` as one `pool.query`; this fails on pooled Neon connections ("cannot insert multiple commands into a prepared statement"). Fixed by splitting into per-statement execution.
- **`next/font` Google Fonts** — AI initially used `next/font/google` for Inter; builds fail when the font CDN is unreachable. Replaced with a `<link>` tag that degrades gracefully.
- **File-based flush** — an AI draft used `navigator.sendBeacon` with a JSON body (wrong content-type); replaced with `fetch(..., { keepalive: true })`.
- **Trash semantics** — first design hard-deleted immediately; revised to a two-stage soft-delete + restore so the Trash view is meaningful.
- Rejected: real-time collab, version history, comments — deliberate scope cuts to keep depth over breadth within the timebox.

## How correctness was verified

- `vitest` suite: permission matrix (`resolveAccess`), markdown converters, and a **full store integration suite** (signup→session→doc→share→star→trash→restore) against a temp data file — 16 tests.
- Live smoke tests with `curl` against the production build: wrong-password rejection, viewer PATCH → 403, revoke → 404, duplicate, export.
- `next build` type-check + lint clean; manual review of every API route for auth checks.

## Judgment calls that were mine, not the model's

- Dual-storage design (zero-config local JSON ↔ Postgres on Vercel via `POSTGRES_URL`/`DATABASE_URL`).
- Permission enforcement exclusively server-side (UI badges are cosmetic; the API is the gate).
- Scoping: chose star/recent/trash/duplicate over real-time collaboration — higher product value per hour in a 4–6h window.
