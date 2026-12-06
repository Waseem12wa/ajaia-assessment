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

const WELCOME_HTML = `<h1>Welcome to Ajaia Docs</h1><p>This document is <strong>shared automatically</strong> across the demo accounts so reviewers can see the sharing model working end to end.</p><h2>What you can try</h2><ul><li><p><strong>Formatting</strong> — bold, <em>italic</em>, <u>underline</u>, headings, lists, quotes and code blocks from the toolbar above.</p></li><li><p><strong>Sharing</strong> — Alice owns this doc. Bob is an <em>editor</em>, Carol is a <em>viewer</em>. Sign in as each to see how permissions change the UI and the API.</p></li><li><p><strong>Import</strong> — upload a <code>.txt</code> or <code>.md</code> file from the dashboard and it becomes an editable document.</p></li><li><p><strong>Autosave</strong> — edits persist automatically; the status in the top bar shows save state.</p></li></ul><h2>Demo accounts</h2><ul><li><p>alice@ajaia.dev — owns this document</p></li><li><p>bob@ajaia.dev — can edit</p></li><li><p>carol@ajaia.dev — can view</p></li></ul><p>All accounts use the password <code>demo1234</code>.</p>`;

interface StoredUser extends User { passwordHash: string }
interface StoredSession { token: string; userId: string; expiresAt: string }
interface Db {
  users: StoredUser[];
  sessions: StoredSession[];
  docs: Doc[];
  shares: Share[];
}

const FILE = path.join(process.cwd(), "data", "db.json");
const rid = () => crypto.randomBytes(8).toString("hex");
const now = () => new Date().toISOString();
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;

// ---------- file store ----------

function seedContent(): Db {
  return {
    users: SEED_USERS.map((u) => ({ ...u, passwordHash: hashPassword(DEMO_PASSWORD) })),
    sessions: [],
    docs: [],
    shares: [],
  };
}

async function ensureWelcomeDoc(db: Db) {
  if (db.docs.some((d) => d.ownerId === "u1")) return;
  const doc: Doc = { id: rid(), ownerId: "u1", title: "Welcome to Ajaia Docs", content: WELCOME_HTML, createdAt: now(), updatedAt: now() };
  db.docs.push(doc);
  db.shares.push({ docId: doc.id, userId: "u2", role: "editor" });
  db.shares.push({ docId: doc.id, userId: "u3", role: "viewer" });
}

async function readFileDb(): Promise<Db> {
  try {
    const db: Db = JSON.parse(await fs.readFile(FILE, "utf8"));
    for (const su of SEED_USERS) {
      const u = db.users.find((x) => x.id === su.id);
      if (!u) db.users.push({ ...su, passwordHash: hashPassword(DEMO_PASSWORD) });
      else if (!u.passwordHash) u.passwordHash = hashPassword(DEMO_PASSWORD);
    }
    await ensureWelcomeDoc(db);
    await writeFileDb(db);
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
  // Upsert demo users; only set the password hash when the account lacks one,
  // so a changed demo password isn't stomped on every boot.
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

// ---------- docs & shares ----------

export async function docsFor(userId: string) {
  if (pgUrl) {
    const p = await pg();
    const owned = (await p.query(
      `SELECT d.*, u.name AS owner_name, u.email AS owner_email FROM docs d JOIN users u ON u.id=d.owner_id
       WHERE d.owner_id=$1 ORDER BY d.updated_at DESC`, [userId])).rows.map(mapDoc);
    const shared = (await p.query(
      `SELECT d.*, s.role, u.name AS owner_name, u.email AS owner_email
       FROM docs d JOIN shares s ON s.doc_id=d.id JOIN users u ON u.id=d.owner_id
       WHERE s.user_id=$1 AND d.owner_id<>$1 ORDER BY d.updated_at DESC`, [userId]
    )).rows.map((r) => ({ ...mapDoc(r), shareRole: r.role as Role }));
    return { owned, shared };
  }
  const db = await readFileDb();
  const ownerOf = (id: string) => {
    const u = db.users.find((x) => x.id === id);
    return { ownerName: u?.name ?? "", ownerEmail: u?.email ?? "" };
  };
  const owned = db.docs.filter((d) => d.ownerId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((d) => ({ ...d, ...ownerOf(d.ownerId) }));
  const shared = db.docs
    .filter((d) => d.ownerId !== userId && db.shares.some((s) => s.docId === d.id && s.userId === userId))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((d) => ({ ...d, shareRole: db.shares.find((s) => s.docId === d.id && s.userId === userId)!.role, ...ownerOf(d.ownerId) }));
  return { owned, shared };
}

export async function getDoc(id: string): Promise<Doc | null> {
  if (pgUrl) {
    const r = await (await pg()).query("SELECT * FROM docs WHERE id=$1", [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }
  return (await readFileDb()).docs.find((d) => d.id === id) ?? null;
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

export async function createDoc(ownerId: string, title: string, content = ""): Promise<Doc> {
  const doc: Doc = { id: rid(), ownerId, title, content, createdAt: now(), updatedAt: now() };
  if (pgUrl) {
    await (await pg()).query(
      "INSERT INTO docs (id, owner_id, title, content) VALUES ($1,$2,$3,$4)",
      [doc.id, doc.ownerId, doc.title, doc.content]);
    return doc;
  }
  const db = await readFileDb();
  db.docs.push(doc);
  await writeFileDb(db);
  return doc;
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

function mapDoc(r: Record<string, unknown>): Doc & { ownerName?: string; ownerEmail?: string } {
  return {
    id: r.id as string,
    ownerId: (r.owner_id ?? r.ownerId) as string,
    title: r.title as string,
    content: r.content as string,
    createdAt: String(r.created_at ?? r.createdAt),
    updatedAt: String(r.updated_at ?? r.updatedAt),
    ...(r.owner_name ? { ownerName: String(r.owner_name) } : {}),
    ...(r.owner_email ? { ownerEmail: String(r.owner_email) } : {}),
  };
}
