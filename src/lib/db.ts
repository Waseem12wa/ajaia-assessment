import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type { Doc, Role, Share, ShareWithUser, User } from "./types";
import { hashPassword } from "./password";

export const DEMO_PASSWORD = "demo1234";

const SEED_USERS: User[] = [
  { id: "u1", email: "alice@ajaia.dev", name: "Alice" },
  { id: "u2", email: "bob@ajaia.dev", name: "Bob" },
  { id: "u3", email: "carol@ajaia.dev", name: "Carol" },
];

const WELCOME_HTML = `<h1>Welcome to Ajaia Docs</h1><p>This document is <strong>shared automatically</strong> across the demo accounts so reviewers can see the sharing model working end to end.</p><h2>What you can try</h2><ul><li><p><strong>Formatting</strong> — bold, <em>italic</em>, <u>underline</u>, headings, lists, quotes and code blocks from the toolbar above.</p></li><li><p><strong>Sharing</strong> — Alice owns this doc. Bob is an <em>editor</em>, Carol is a <em>viewer</em>. Sign in as each to see how permissions change the UI and the API.</p></li><li><p><strong>Import</strong> — drop a <code>.txt</code>, <code>.md</code> or <code>.docx</code> file onto the dashboard and it becomes an editable document.</p></li><li><p><strong>Organize</strong> — star documents, check <em>Recent</em>, and use the Trash to delete and restore.</p></li><li><p><strong>Autosave</strong> — edits persist automatically; the status in the top bar shows save state.</p></li></ul><h2>Demo accounts</h2><ul><li><p>alice@ajaia.dev — owns this document</p></li><li><p>bob@ajaia.dev — can edit</p></li><li><p>carol@ajaia.dev — can view</p></li></ul><p>All accounts use the password <code>demo1234</code>.</p>`;

interface StoredUser extends User { passwordHash: string }
interface StoredSession { token: string; userId: string; expiresAt: string }
interface Star { userId: string; docId: string }
interface DocView { userId: string; docId: string; openedAt: string }
interface Db {
  users: StoredUser[];
  sessions: StoredSession[];
  docs: Doc[];
  shares: Share[];
  stars: Star[];
  views: DocView[];
}

const FILE = process.env.AJAIA_DB_FILE || path.join(process.cwd(), "data", "db.json");
const rid = () => crypto.randomBytes(8).toString("hex");
const now = () => new Date().toISOString();
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

// ---------- file store ----------

function seedContent(): Db {
  return {
    users: SEED_USERS.map((u) => ({ ...u, passwordHash: hashPassword(DEMO_PASSWORD) })),
    sessions: [], docs: [], shares: [], stars: [], views: [],
  };
}

async function ensureWelcomeDoc(db: Db) {
  if (db.docs.some((d) => d.ownerId === "u1")) return;
  const doc: Doc = { id: rid(), ownerId: "u1", title: "Welcome to Ajaia Docs", content: WELCOME_HTML, createdAt: now(), updatedAt: now(), deletedAt: null, sourceName: null };
  db.docs.push(doc);
  db.shares.push({ docId: doc.id, userId: "u2", role: "editor" });
  db.shares.push({ docId: doc.id, userId: "u3", role: "viewer" });
}

async function readFileDb(): Promise<Db> {
  try {
    const db: Db = JSON.parse(await fs.readFile(FILE, "utf8"));
    db.stars ??= []; db.views ??= [];
    let changed = false;
    for (const su of SEED_USERS) {
      const u = db.users.find((x) => x.id === su.id);
      if (!u) { db.users.push({ ...su, passwordHash: hashPassword(DEMO_PASSWORD) }); changed = true; }
      else if (!u.passwordHash) { u.passwordHash = hashPassword(DEMO_PASSWORD); changed = true; }
    }
    for (const d of db.docs) if (d.deletedAt === undefined) { d.deletedAt = null; changed = true; }
    const before = db.docs.length;
    await ensureWelcomeDoc(db);
    if (changed || db.docs.length !== before) await writeFileDb(db);
    return db;
  } catch {
    const db = seedContent();
    await ensureWelcomeDoc(db);
    await writeFileDb(db);
    return db;
  }
}

async function writeFileDb(db: Db) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2));
}

// ---------- postgres store ----------

const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
let pool: import("pg").Pool | null = null;
async function pg() {
  if (!pool) {
    const { Pool } = await import("pg");
    pool = new Pool({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
    const schema = await fs.readFile(path.join(process.cwd(), "schema.sql"), "utf8");
    // Pooled connections use the prepared-statement protocol, which rejects
    // multi-statement queries — run each statement on its own.
    for (const stmt of schema.split(";").map((s) => s.trim()).filter(Boolean))
      await pool.query(stmt);
    await seedPostgres(pool);
  }
  return pool;
}

async function seedPostgres(p: import("pg").Pool) {
  for (const su of SEED_USERS) {
    const hash = hashPassword(DEMO_PASSWORD);
    await p.query(
      `INSERT INTO users (id, email, name, password_hash) VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO UPDATE SET
         email = excluded.email, name = excluded.name,
         password_hash = CASE WHEN users.password_hash = '' THEN excluded.password_hash ELSE users.password_hash END`,
      [su.id, su.email, su.name, hash]
    );
    await p.query(
      `UPDATE users SET password_hash=$2 WHERE lower(email)=lower($1) AND password_hash=''`,
      [su.email, hash]
    );
  }
  const hasDocs = await p.query("SELECT 1 FROM docs WHERE owner_id='u1' LIMIT 1");
  if (hasDocs.rows.length === 0) {
    const id = rid();
    await p.query(
      "INSERT INTO docs (id, owner_id, title, content) VALUES ($1,'u1','Welcome to Ajaia Docs',$2)",
      [id, WELCOME_HTML]
    );
    await p.query(
      "INSERT INTO shares (doc_id, user_id, role) VALUES ($1,'u2','editor'),($1,'u3','viewer') ON CONFLICT DO NOTHING",
      [id]
    );
  }
}

// ---------- users & sessions ----------

export async function listUsers(): Promise<User[]> {
  if (pgUrl) {
    return (await (await pg()).query("SELECT id, email, name FROM users ORDER BY created_at, id")).rows;
  }
  return (await readFileDb()).users.map(({ id, email, name }) => ({ id, email, name }));
}

export async function findUserAuth(email: string): Promise<StoredUser | null> {
  if (pgUrl) {
    const r = await (await pg()).query(
      "SELECT id, email, name, password_hash AS \"passwordHash\" FROM users WHERE lower(email)=lower($1)",
      [email.trim()]
    );
    return r.rows[0] ?? null;
  }
  const db = await readFileDb();
  return db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ?? null;
}

export async function createUser(email: string, name: string, passwordHash: string): Promise<User | "exists"> {
  const user: StoredUser = { id: rid(), email: email.trim().toLowerCase(), name: name.trim().slice(0, 80), passwordHash };
  if (pgUrl) {
    const p = await pg();
    const dup = await p.query("SELECT 1 FROM users WHERE lower(email)=lower($1)", [user.email]);
    if (dup.rows.length) return "exists";
    await p.query("INSERT INTO users (id, email, name, password_hash) VALUES ($1,$2,$3,$4)",
      [user.id, user.email, user.name, user.passwordHash]);
    return { id: user.id, email: user.email, name: user.name };
  }
  const db = await readFileDb();
  if (db.users.some((u) => u.email.toLowerCase() === user.email)) return "exists";
  db.users.push(user);
  await writeFileDb(db);
  return { id: user.id, email: user.email, name: user.name };
}

export async function updateUserName(userId: string, name: string): Promise<void> {
  const n = name.trim().slice(0, 80);
  if (!n) return;
  if (pgUrl) {
    await (await pg()).query("UPDATE users SET name=$1 WHERE id=$2", [n, userId]);
    return;
  }
  const db = await readFileDb();
  const u = db.users.find((x) => x.id === userId);
  if (u) { u.name = n; await writeFileDb(db); }
}

export async function createSession(userId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex");
  const expires = new Date(Date.now() + SESSION_TTL_MS);
  if (pgUrl) {
    await (await pg()).query("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1,$2,$3)",
      [token, userId, expires]);
    return token;
  }
  const db = await readFileDb();
  db.sessions = db.sessions.filter((s) => s.expiresAt > now());
  db.sessions.push({ token, userId, expiresAt: expires.toISOString() });
  await writeFileDb(db);
  return token;
}

export async function getSessionUser(token: string): Promise<User | null> {
  if (pgUrl) {
    const r = await (await pg()).query(
      `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id=s.user_id
       WHERE s.token=$1 AND s.expires_at > now()`, [token]);
    return r.rows[0] ?? null;
  }
  const db = await readFileDb();
  const s = db.sessions.find((x) => x.token === token && x.expiresAt > now());
  if (!s) return null;
  const u = db.users.find((x) => x.id === s.userId);
  return u ? { id: u.id, email: u.email, name: u.name } : null;
}

export async function deleteSession(token: string) {
  if (pgUrl) {
    await (await pg()).query("DELETE FROM sessions WHERE token=$1", [token]);
    return;
  }
  const db = await readFileDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  await writeFileDb(db);
}

// ---------- docs, stars, views, shares ----------

export interface DocListItem extends Doc {
  starred?: boolean;
  shareRole?: Role;
  ownerName?: string;
  ownerEmail?: string;
  openedAt?: string;
}

export async function docsFor(userId: string) {
  if (pgUrl) {
    const p = await pg();
    const starSel = "EXISTS(SELECT 1 FROM stars st WHERE st.doc_id=d.id AND st.user_id=$1) AS starred";
    const owned = (await p.query(
      `SELECT d.*, u.name AS owner_name, u.email AS owner_email, ${starSel}
       FROM docs d JOIN users u ON u.id=d.owner_id
       WHERE d.owner_id=$1 AND d.deleted_at IS NULL ORDER BY d.updated_at DESC`, [userId])).rows.map(mapDoc);
    const shared = (await p.query(
      `SELECT d.*, s.role, u.name AS owner_name, u.email AS owner_email, ${starSel}
       FROM docs d JOIN shares s ON s.doc_id=d.id JOIN users u ON u.id=d.owner_id
       WHERE s.user_id=$1 AND d.owner_id<>$1 AND d.deleted_at IS NULL ORDER BY d.updated_at DESC`, [userId]
    )).rows.map((r) => ({ ...mapDoc(r), shareRole: r.role as Role }));
    const trash = (await p.query(
      `SELECT d.*, u.name AS owner_name, u.email AS owner_email, ${starSel}
       FROM docs d JOIN users u ON u.id=d.owner_id
       WHERE d.owner_id=$1 AND d.deleted_at IS NOT NULL ORDER BY d.deleted_at DESC`, [userId])).rows.map(mapDoc);
    const recent = (await p.query(
      `SELECT d.*, v.opened_at, u.name AS owner_name, u.email AS owner_email, ${starSel},
              (SELECT s2.role FROM shares s2 WHERE s2.doc_id=d.id AND s2.user_id=$1) AS share_role
       FROM doc_views v JOIN docs d ON d.id=v.doc_id JOIN users u ON u.id=d.owner_id
       WHERE v.user_id=$1 AND d.deleted_at IS NULL
         AND (d.owner_id=$1 OR EXISTS(SELECT 1 FROM shares s3 WHERE s3.doc_id=d.id AND s3.user_id=$1))
       ORDER BY v.opened_at DESC LIMIT 12`, [userId]
    )).rows.map((r) => ({ ...mapDoc(r), shareRole: (r.share_role ?? undefined) as Role | undefined, openedAt: String(r.opened_at) }));
    return { owned, shared, trash, recent };
  }
  const db = await readFileDb();
  const starSet = new Set(db.stars.filter((s) => s.userId === userId).map((s) => s.docId));
  const shareRoleOf = (docId: string) => db.shares.find((s) => s.docId === docId && s.userId === userId)?.role;
  const ownerOf = (id: string) => {
    const u = db.users.find((x) => x.id === id);
    return { ownerName: u?.name ?? "", ownerEmail: u?.email ?? "" };
  };
  const decorate = (d: Doc): DocListItem => ({ ...d, starred: starSet.has(d.id), ...ownerOf(d.ownerId) });
  const live = db.docs.filter((d) => !d.deletedAt);
  const owned = live.filter((d) => d.ownerId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map(decorate);
  const shared = live.filter((d) => d.ownerId !== userId && shareRoleOf(d.id))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((d) => ({ ...decorate(d), shareRole: shareRoleOf(d.id)! }));
  const trash = db.docs.filter((d) => d.ownerId === userId && d.deletedAt)
    .sort((a, b) => (b.deletedAt ?? "").localeCompare(a.deletedAt ?? "")).map(decorate);
  const accessible = new Set([...owned, ...shared].map((d) => d.id));
  const byId = new Map(db.docs.map((d) => [d.id, d]));
  const recent = db.views.filter((v) => v.userId === userId && accessible.has(v.docId))
    .sort((a, b) => b.openedAt.localeCompare(a.openedAt)).slice(0, 12)
    .map((v) => { const d = byId.get(v.docId)!; return { ...decorate(d), shareRole: d.ownerId === userId ? undefined : shareRoleOf(d.id), openedAt: v.openedAt }; });
  return { owned, shared, trash, recent };
}

export async function getDoc(id: string): Promise<Doc | null> {
  if (pgUrl) {
    const r = await (await pg()).query("SELECT * FROM docs WHERE id=$1", [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }
  return (await readFileDb()).docs.find((d) => d.id === id) ?? null;
}

export async function touchView(userId: string, docId: string) {
  if (pgUrl) {
    await (await pg()).query(
      `INSERT INTO doc_views (user_id, doc_id, opened_at) VALUES ($1,$2,now())
       ON CONFLICT (user_id, doc_id) DO UPDATE SET opened_at=now()`, [userId, docId]);
    return;
  }
  const db = await readFileDb();
  const i = db.views.findIndex((v) => v.userId === userId && v.docId === docId);
  if (i >= 0) db.views[i].openedAt = now(); else db.views.push({ userId, docId, openedAt: now() });
  await writeFileDb(db);
}

export async function setStar(userId: string, docId: string, starred: boolean) {
  if (pgUrl) {
    const p = await pg();
    if (starred) await p.query("INSERT INTO stars (user_id, doc_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [userId, docId]);
    else await p.query("DELETE FROM stars WHERE user_id=$1 AND doc_id=$2", [userId, docId]);
    return;
  }
  const db = await readFileDb();
  const i = db.stars.findIndex((s) => s.userId === userId && s.docId === docId);
  if (starred && i < 0) db.stars.push({ userId, docId });
  if (!starred && i >= 0) db.stars.splice(i, 1);
  await writeFileDb(db);
}

export async function docShares(docId: string): Promise<ShareWithUser[]> {
  if (pgUrl) {
    const r = await (await pg()).query(
      `SELECT s.doc_id AS "docId", s.user_id AS "userId", s.role, u.email, u.name
       FROM shares s JOIN users u ON u.id=s.user_id WHERE s.doc_id=$1 ORDER BY u.name`, [docId]);
    return r.rows;
  }
  const db = await readFileDb();
  return db.shares.filter((s) => s.docId === docId).map((s) => ({
    ...s,
    email: db.users.find((u) => u.id === s.userId)?.email ?? "",
    name: db.users.find((u) => u.id === s.userId)?.name ?? "",
  }));
}

export async function createDoc(ownerId: string, title: string, content = "", sourceName: string | null = null): Promise<Doc> {
  const doc: Doc = { id: rid(), ownerId, title, content, createdAt: now(), updatedAt: now(), deletedAt: null, sourceName };
  if (pgUrl) {
    await (await pg()).query(
      "INSERT INTO docs (id, owner_id, title, content, source_name) VALUES ($1,$2,$3,$4,$5)",
      [doc.id, doc.ownerId, doc.title, doc.content, doc.sourceName]);
    return doc;
  }
  const db = await readFileDb();
  db.docs.push(doc);
  await writeFileDb(db);
  return doc;
}

export async function duplicateDoc(sourceId: string, newOwnerId: string): Promise<Doc | null> {
  const src = await getDoc(sourceId);
  if (!src || src.deletedAt) return null;
  return createDoc(newOwnerId, `${src.title} (copy)`.slice(0, 200), src.content, src.sourceName ?? null);
}

export async function updateDoc(id: string, patch: { title?: string; content?: string }) {
  if (pgUrl) {
    const p = await pg();
    if (patch.title !== undefined) await p.query("UPDATE docs SET title=$1, updated_at=now() WHERE id=$2", [patch.title, id]);
    if (patch.content !== undefined) await p.query("UPDATE docs SET content=$1, updated_at=now() WHERE id=$2", [patch.content, id]);
    return;
  }
  const db = await readFileDb();
  const d = db.docs.find((x) => x.id === id);
  if (!d) return;
  if (patch.title !== undefined) d.title = patch.title;
  if (patch.content !== undefined) d.content = patch.content;
  d.updatedAt = now();
  await writeFileDb(db);
}

export async function setDocTrashed(id: string, ownerId: string, trashed: boolean): Promise<boolean> {
  if (pgUrl) {
    const r = await (await pg()).query(
      "UPDATE docs SET deleted_at = CASE WHEN $3 THEN now() ELSE NULL END WHERE id=$1 AND owner_id=$2",
      [id, ownerId, trashed]);
    return (r.rowCount ?? 0) > 0;
  }
  const db = await readFileDb();
  const d = db.docs.find((x) => x.id === id && x.ownerId === ownerId);
  if (!d) return false;
  d.deletedAt = trashed ? now() : null;
  await writeFileDb(db);
  return true;
}

export async function deleteDoc(id: string, ownerId: string): Promise<boolean> {
  if (pgUrl) {
    const r = await (await pg()).query("DELETE FROM docs WHERE id=$1 AND owner_id=$2", [id, ownerId]);
    return (r.rowCount ?? 0) > 0;
  }
  const db = await readFileDb();
  const i = db.docs.findIndex((d) => d.id === id && d.ownerId === ownerId);
  if (i < 0) return false;
  db.docs.splice(i, 1);
  db.shares = db.shares.filter((s) => s.docId !== id);
  db.stars = db.stars.filter((s) => s.docId !== id);
  db.views = db.views.filter((v) => v.docId !== id);
  await writeFileDb(db);
  return true;
}

export async function shareDoc(docId: string, email: string, role: Role): Promise<User | null> {
  if (pgUrl) {
    const p = await pg();
    const u = (await p.query("SELECT id, email, name FROM users WHERE lower(email)=lower($1)", [email])).rows[0];
    if (!u) return null;
    await p.query(
      `INSERT INTO shares (doc_id, user_id, role) VALUES ($1,$2,$3)
       ON CONFLICT (doc_id, user_id) DO UPDATE SET role=$3`, [docId, u.id, role]);
    return u;
  }
  const db = await readFileDb();
  const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u) return null;
  const i = db.shares.findIndex((s) => s.docId === docId && s.userId === u.id);
  if (i >= 0) db.shares[i].role = role; else db.shares.push({ docId, userId: u.id, role });
  await writeFileDb(db);
  return u;
}

export async function unshareDoc(docId: string, userId: string): Promise<void> {
  if (pgUrl) {
    await (await pg()).query("DELETE FROM shares WHERE doc_id=$1 AND user_id=$2", [docId, userId]);
    return;
  }
  const db = await readFileDb();
  db.shares = db.shares.filter((s) => !(s.docId === docId && s.userId === userId));
  await writeFileDb(db);
}

export async function sharesFor(docId: string): Promise<Share[]> {
  return (await docShares(docId)).map(({ docId: d, userId, role }) => ({ docId: d, userId, role }));
}

function mapDoc(r: Record<string, unknown>): DocListItem {
  return {
    id: r.id as string,
    ownerId: (r.owner_id ?? r.ownerId) as string,
    title: r.title as string,
    content: r.content as string,
    createdAt: String(r.created_at ?? r.createdAt),
    updatedAt: String(r.updated_at ?? r.updatedAt),
    deletedAt: r.deleted_at || r.deletedAt ? String(r.deleted_at ?? r.deletedAt) : null,
    sourceName: (r.source_name ?? r.sourceName ?? null) as string | null,
    ...(r.starred !== undefined ? { starred: !!r.starred } : {}),
    ...(r.owner_name ? { ownerName: String(r.owner_name) } : {}),
    ...(r.owner_email ? { ownerEmail: String(r.owner_email) } : {}),
  };
}
