# Submission contents

- `src/` — application source (Next.js App Router, TypeScript)
  - `src/app/page.tsx` — marketing landing (redirects signed-in users to the app)
  - `src/app/login`, `src/app/signup` — real email/password auth pages
  - `src/app/app/page.tsx` — workspace: Home dashboard, My documents, Shared with me, Starred, Recent, Trash; grid/list views, search, sort, drag-and-drop import with real upload progress
  - `src/app/app/doc/[id]/page.tsx` — editor page: inline rename, autosave, star, share modal, duplicate, Markdown export, trash/restore
  - `src/app/app/settings` — profile management
  - `src/components/` — Tiptap editor, ShareModal, UserMenu, Logo, SiteHeader/SiteFooter, Toaster
  - `src/app/api/` — REST-ish route handlers: auth (login/signup/logout), docs CRUD, star, duplicate, share/revoke, upload, users, me
  - `src/lib/access.ts` — pure permission resolver (unit-tested)
  - `src/lib/db.ts` — storage layer: JSON file locally, Postgres via `DATABASE_URL`/`POSTGRES_URL` (auto-migrates + seeds)
  - `src/lib/password.ts` — scrypt hashing; `src/lib/markdown.ts` — text↔HTML↔MD converters
  - `schema.sql` — Postgres schema (users, sessions, docs, shares, stars, doc_views)
- `tests/` — vitest: permission matrix, markdown converters, and a full file-store integration suite (signup→session→doc→share→star→trash→restore) — 16 tests
- `README.md` — setup/run instructions and feature summary
- `ARCHITECTURE.md` — decisions, prioritization, deliberate scope cuts
- `AI_WORKFLOW.md` — how AI tools were used, what was changed/rejected, verification
- `WALKTHROUGH.txt` — walkthrough video link
- `LIVE_URL.txt` — deployed product URL

## Seeded demo accounts (password `demo1234`)

| Email | Role in seeded data |
|---|---|
| `alice@ajaia.dev` | owns the seeded "Welcome to Ajaia Docs" document |
| `bob@ajaia.dev` | can edit it |
| `carol@ajaia.dev` | can view it |

New accounts can be created on `/signup` — they are real DB users and work with sharing.

## Known limits (stated honestly)

- No real-time multi-cursor editing, comments, or version history (see ARCHITECTURE.md for next steps).
- File store is JSON locally; production needs the Postgres env var or data is ephemeral.
- Import: `.txt`, `.md`, `.docx` only (2 MB max).
