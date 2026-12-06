# Submission contents

- `src/` — application source (Next.js App Router, TypeScript)
  - `src/app/page.tsx` — dashboard: login picker, owned/shared doc lists, create, import
  - `src/app/doc/[id]/page.tsx` — editor + share management
  - `src/components/Editor.tsx` — Tiptap rich-text editor + toolbar
  - `src/app/api/` — REST-ish route handlers (docs CRUD, share, upload, login, users)
  - `src/lib/access.ts` — pure permission resolver (unit-tested)
  - `src/lib/db.ts` — storage layer: JSON file locally, Postgres via `DATABASE_URL`/`POSTGRES_URL`
  - `schema.sql` — Postgres schema + seeded demo users
- `tests/access.test.ts` — vitest unit tests for the permission matrix
- `README.md` — setup/run instructions and feature summary
- `ARCHITECTURE.md` — decisions, prioritization, and deliberate scope cuts
- `AI_NOTES.md` — how AI tools were used, what was changed/rejected, how work was verified
- `VIDEO.txt` — walkthrough video link
- `LIVE_URL.txt` — deployed product URL

## Seeded demo accounts

`alice@ajaia.dev` · `bob@ajaia.dev` · `carol@ajaia.dev` — sign in with one click, no password.

## Known limits (stated honestly)

- Auth is simulated (seeded users, cookie session) — intentional scope cut.
- No real-time multi-cursor editing; no version history; no export.
- File store is JSON locally; production needs the Postgres env var or data is ephemeral.
- Share revocation exists in the data model but not the UI.
