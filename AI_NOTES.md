# AI workflow note

## Tools used

- **Devin (SWE-2) via its CLI** — primary coding assistant for scaffolding, API routes, React components, and debugging.
- ChatGPT-style prompting during planning to compare editor-library options and storage strategies.

## Where AI materially sped things up

- **Boilerplate elimination**: route handlers, the Tiptap toolbar wiring, and the dual file/Postgres storage driver were drafted by the model in one pass each — roughly 60–70% of the typing.
- **Edge-case enumeration**: asking the model to list "ways the share flow breaks" surfaced the two cases I then enforced in code (sharing with yourself, sharing a non-existent email).
- **Markdown→HTML import**: the line-mapping logic (headings → h1/h2, `- ` → list items, `</ul><ul>` merge) was AI-drafted; I reviewed and trimmed it.

## What I changed or rejected

- **Rejected a database-only design.** The model's first pass assumed Postgres everywhere; that would have required reviewers to provision a database before running anything. I replaced it with a JSON-file default so `npm install && npm run dev` just works.
- **Rejected real auth scaffolding.** Early drafts included a password/session system; I cut it — the rubric scores sharing logic, not auth plumbing.
- **Rewrote the permission layer myself.** The model's inline `if (doc.ownerId !== user.id) 403` checks scattered through routes duplicated logic and missed the shared-viewer case. I extracted it into `resolveAccess()` and wrote tests against that function instead of trusting generated coverage.
- **Trimmed generated CSS** — the first pass was ~3x longer than needed.

## How I verified

- `npm run build` — typecheck + production compile clean.
- `vitest` — access-matrix tests: owner/editor/viewer/stranger/anonymous × doc present/absent.
- Manual pass of every flow in the browser: create, rename, format, save, refresh-persist, share (editor + viewer), foreign-user access denial, .md import, oversize/wrong-type rejection.
- Checked that enforcement is server-side: a viewer hitting PATCH directly gets 403.
