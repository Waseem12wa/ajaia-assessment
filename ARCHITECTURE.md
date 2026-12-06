# Architecture note

## Shape

```
Browser (React + Tiptap)  →  Next.js Route Handlers (REST-ish JSON)  →  Store (JSON file | Postgres)
```

One Next.js app keeps frontend and backend in a single deployable with no extra services, which mattered more than any specific technology inside the timebox.

## Decisions and why

**Tiptap for editing.** Bold/italic/underline/headings/lists were the stated bar; Tiptap gives that plus a clean HTML serialization that persists losslessly. Writing a custom contentEditable layer would have burned the budget on caret and cross-browser bugs for zero product gain.

**Access model: single `shares` table, resolved server-side.** `resolveAccess(doc, shares, userId)` in `src/lib/access.ts` is a pure function — the entire permission rule set lives in ~15 lines and is unit-tested. Owner > editor > viewer. Enforcement lives in the route handlers, never in the UI: viewers get a read-only editor and API PATCH returns 403. This is the part of the build I refused to fake.

**Simulated auth, real session.** Three seeded users and an httpOnly cookie. I deliberately did not build signup/passwords/OAuth — the assignment asks to demonstrate sharing semantics, and real auth would have consumed half the budget for a feature the rubric doesn't score. The cookie boundary means swapping in a real provider later touches only `src/lib/auth.ts`.

**Storage: two drivers, one interface.** `src/lib/db.ts` exposes a small async API (`docsFor`, `getDoc`, `createDoc`, `updateDoc`, `shareDoc`, `docShares`). Locally it reads/writes `data/db.json` — zero setup for a reviewer. In production, `DATABASE_URL`/`POSTGRES_URL` switches it to Postgres (`pg`) with `schema.sql` auto-applied. JSON-in-a-file is a deliberate trade: it keeps "run it in one command" true at the cost of concurrent-write safety, which doesn't matter at demo scale.

**Upload = import, not attachment.** I picked the interpretation that turns an uploaded `.txt`/`.md` into a new editable document — it's the product-relevant one (it exercises the editor pipeline end to end) and avoids blob storage. Type and size validated server-side; content is escaped before becoming HTML.

## What I prioritized

1. Permissions done correctly (tested, enforced server-side) — the feature most likely to be probed.
2. A clean editing loop: create → edit → save → reopen, with formatting intact.
3. Import + sharing as complete, demonstrable flows.
4. Deployability with zero paid dependencies.

## Deprioritized deliberately

- **Real-time collaboration** (presence, OT/CRDT): the single biggest scope risk — a partial Yjs build would have eaten the whole timebox. Would add next via y-tiptap over a WebSocket service.
- **Version history**: easy next step — append-only `doc_versions` on each save.
- **PDF export**: `html → pdf` via a print stylesheet is cheap; skipped.
- **Partial**: viewer read-only mode is a display choice, not a separate doc type; share revocation exists in the model but has no UI.

## Failure handling

- 401 unauthenticated, 403 non-owner rename/share, 404 unknown doc/email, 415 wrong file type, 413 oversized file.
- Title capped at 200 chars; content at 500 KB; uploads at 512 KB.
- `currentUser()` fails closed — no cookie, no access.
