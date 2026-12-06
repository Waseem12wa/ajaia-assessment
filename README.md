# Ajaia Docs

A collaborative rich-text document workspace — a deliberately scoped "Google Docs lite" built for the Ajaia AI-Native Full-Stack assignment.

## What it does

- **Accounts & auth** — real signup/sign-in with scrypt-hashed passwords and server-side sessions (7-day httpOnly cookie). All accounts are stored in and managed through the database.
- **Documents** — create, rename inline, edit, autosave (~1s debounce), reopen. Documents persist across refresh.
- **Rich text** — bold, italic, underline, strikethrough, H1–H3, bulleted/numbered lists, blockquotes, code blocks, links, alignment, dividers, undo/redo (Tiptap).
- **File import** — drag-and-drop or picker: `.txt`, `.md`, and `.docx` become new editable documents, with real upload progress. Max 2 MB.
- **Sharing** — an owner shares by email with **Can edit** or **Can view**, and can change roles or revoke access any time. Shared documents appear in the recipient's "Shared with me" section with a role badge. Only the owner can rename, delete, or manage shares — enforced server-side on every request.
- **Organize** — star documents, a Recent list (per-user open history), Trash with restore / delete-forever, duplicate, and Markdown export.
- **Workspace** — Home dashboard with stats and "jump back in" strip, search, sort, grid/list views, collapsible dark sidebar, settings page, fully responsive layout.
- **Persistence** — JSON file store (`data/db.json`) locally; Postgres when `DATABASE_URL`/`POSTGRES_URL` is set (e.g. Vercel Postgres — `schema.sql` auto-applies and demo data seeds on first request).

## Demo accounts

All seeded accounts use the password **`demo1234`** — also available as one-click sign-in on the login page:

| Name | Email | Seed access |
|---|---|---|
| Alice | `alice@ajaia.dev` | owns the seeded "Welcome to Ajaia Docs" doc |
| Bob | `bob@ajaia.dev` | can **edit** the welcome doc |
| Carol | `carol@ajaia.dev` | can **view** the welcome doc |

New accounts can also be created on the signup page — they are stored in the database like any other user.

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # vitest — access-control unit tests
npm run build && npm start   # production
```

Requires Node 18.18+ or 20+. No paid services needed.

## Demo the sharing flow

1. Sign in as **Alice** → open "Welcome to Ajaia Docs" → **Share** → add `bob@ajaia.dev` (Can edit).
2. Sign out → sign in as **Bob** → the doc appears under "Shared with me"; Bob can edit but not rename, delete, or share.
3. Sign in as **Carol** → she sees a read-only editor. Revoking access in the share dialog removes the doc instantly.

## Deploy (Vercel)

1. Push this repo to GitHub and import it in Vercel.
2. Add a **Vercel Postgres** (or any Postgres) storage integration — it injects `POSTGRES_URL`; the app switches to Postgres automatically, creates its tables, and seeds demo accounts on first request.
3. Without a database env var the deployment still runs but uses the ephemeral file store (data resets between deployments) — so add Postgres for a persistent demo.

## Intentional limits

- No real-time presence/cursors, comments, or version history (see ARCHITECTURE.md for what I'd build next).
- Import supports `.txt`, `.md`, `.docx` only (2 MB).
