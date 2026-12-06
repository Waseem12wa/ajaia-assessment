# Ajaia Docs

A lightweight collaborative document editor — a deliberately scoped "Google Docs lite" built for the Ajaia AI-Native Full-Stack assignment.

## What it does

- **Documents** — create, rename, edit, save, reopen. Documents persist across refresh.
- **Rich text** — bold, italic, underline, H1–H3, bulleted and numbered lists (Tiptap).
- **File import** — upload a `.txt` or `.md` file to create a new editable document. Markdown `#`/`##` headings and `-`/`*` bullets map to real markup. Max 512 KB; other types are rejected with a clear message.
- **Sharing** — a document owner shares by email with **Can edit** or **Can view**. Shared documents appear in the recipient's "Shared with you" section with a role badge. Only the owner can rename or manage shares.
- **Mocked auth** — three seeded accounts (intentional scope cut, see ARCHITECTURE.md):

  | Name | Email |
  |---|---|
  | Alice | `alice@ajaia.dev` |
  | Bob | `bob@ajaia.dev` |
  | Carol | `carol@ajaia.dev` |

- **Persistence** — JSON file store (`data/db.json`) locally; Postgres when `DATABASE_URL`/`POSTGRES_URL` is set (e.g. Vercel Postgres — `schema.sql` auto-applies on first request).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # vitest — access-control unit tests
npm run build && npm start   # production
```

Requires Node 18.18+ or 20+. No paid services needed.

## Demo the sharing flow

1. Sign in as **Alice** → New document → write something → Share with `bob@ajaia.dev` (Can edit).
2. Sign out → sign in as **Bob** → the doc appears under "Shared with you"; Bob can edit but not rename or share.
3. Share with `carol@ajaia.dev` (Can view) → Carol sees a read-only editor.

## Deploy (Vercel)

1. Push this repo to GitHub and import it in Vercel.
2. Add a **Vercel Postgres** (or any Postgres) storage integration — it injects `POSTGRES_URL`; the app switches to Postgres automatically and creates its tables on first request.
3. Without a database env var the deployment still runs but uses the ephemeral file store (data resets between deployments) — so add Postgres for a persistent demo.

## Intentional limits

- No real-time presence/cursors, comments, version history, or PDF export (see ARCHITECTURE.md for what I'd build next).
- Auth is simulated with seeded accounts — no passwords or signup.
- Only `.txt`/`.md` upload supported.
