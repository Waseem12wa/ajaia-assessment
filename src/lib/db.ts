import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";
import type { Doc, Role, Share, ShareWithUser, User } from "./types";

const SEED_USERS: User[] = [
  { id: "u1", email: "alice@ajaia.dev", name: "Alice" },
  { id: "u2", email: "bob@ajaia.dev", name: "Bob" },
  { id: "u3", email: "carol@ajaia.dev", name: "Carol" },
];

interface Db {
  users: User[];
  docs: Doc[];
  shares: Share[];
}

const FILE = path.join(process.cwd(), "data", "db.json");

async function readFile(): Promise<Db> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    const db: Db = { users: SEED_USERS, docs: [], shares: [] };
    await writeFile(db);
    return db;
  }
}

async function writeFile(db: Db) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(db, null, 2));
}

const pgUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
let pool: import("pg").Pool | null = null;
async function pg() {
  if (!pool) {
    const { Pool } = await import("pg");
    pool = new Pool({ connectionString: pgUrl, ssl: { rejectUnauthorized: false } });
    const schema = await fs.readFile(path.join(process.cwd(), "schema.sql"), "utf8");
    await pool.query(schema);
  }
  return pool;
}

const rid = () => crypto.randomBytes(8).toString("hex");

// ---------- public API (used by route handlers) ----------

export async function listUsers(): Promise<User[]> {
  if (pgUrl) return (await (await pg()).query("SELECT * FROM users ORDER BY id")).rows;
  return (await readFile()).users;
}

export async function docsFor(userId: string) {
  if (pgUrl) {
    const p = await pg();
    const owned = (await p.query(
      "SELECT * FROM docs WHERE owner_id=$1 ORDER BY updated_at DESC", [userId])).rows.map(mapDoc);
    const shared = (await p.query(
      `SELECT d.*, s.role FROM docs d JOIN shares s ON s.doc_id=d.id
       WHERE s.user_id=$1 AND d.owner_id<>$1 ORDER BY d.updated_at DESC`, [userId]
    )).rows.map((r) => ({ ...mapDoc(r), shareRole: r.role as Role }));
    return { owned, shared };
  }
  const db = await readFile();
  const owned = db.docs.filter((d) => d.ownerId === userId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const shared = db.docs
    .filter((d) => d.ownerId !== userId && db.shares.some((s) => s.docId === d.id && s.userId === userId))
    .map((d) => ({ ...d, shareRole: db.shares.find((s) => s.docId === d.id && s.userId === userId)!.role }));
  return { owned, shared };
}

export async function getDoc(id: string): Promise<Doc | null> {
  if (pgUrl) {
    const r = await (await pg()).query("SELECT * FROM docs WHERE id=$1", [id]);
    return r.rows[0] ? mapDoc(r.rows[0]) : null;
  }
  return (await readFile()).docs.find((d) => d.id === id) ?? null;
}

export async function docShares(docId: string): Promise<ShareWithUser[]> {
  if (pgUrl) {
    const r = await (await pg()).query(
      `SELECT s.doc_id AS "docId", s.user_id AS "userId", s.role, u.email, u.name
       FROM shares s JOIN users u ON u.id=s.user_id WHERE s.doc_id=$1`, [docId]);
    return r.rows;
  }
  const db = await readFile();
  return db.shares.filter((s) => s.docId === docId).map((s) => ({
    ...s,
    email: db.users.find((u) => u.id === s.userId)?.email ?? "",
    name: db.users.find((u) => u.id === s.userId)?.name ?? "",
  }));
}

export async function createDoc(ownerId: string, title: string, content = ""): Promise<Doc> {
  const doc: Doc = { id: rid(), ownerId, title, content, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (pgUrl) {
    await (await pg()).query(
      "INSERT INTO docs (id, owner_id, title, content) VALUES ($1,$2,$3,$4)",
      [doc.id, doc.ownerId, doc.title, doc.content]);
    return doc;
  }
  const db = await readFile();
  db.docs.push(doc);
  await writeFile(db);
  return doc;
}

export async function updateDoc(id: string, patch: { title?: string; content?: string }) {
  if (pgUrl) {
    const p = await pg();
    if (patch.title !== undefined) await p.query("UPDATE docs SET title=$1, updated_at=now() WHERE id=$2", [patch.title, id]);
    if (patch.content !== undefined) await p.query("UPDATE docs SET content=$1, updated_at=now() WHERE id=$2", [patch.content, id]);
    return;
  }
  const db = await readFile();
  const d = db.docs.find((x) => x.id === id);
  if (!d) return;
  if (patch.title !== undefined) d.title = patch.title;
  if (patch.content !== undefined) d.content = patch.content;
  d.updatedAt = new Date().toISOString();
  await writeFile(db);
}

export async function shareDoc(docId: string, email: string, role: Role): Promise<User | null> {
  if (pgUrl) {
    const p = await pg();
    const u = (await p.query("SELECT * FROM users WHERE lower(email)=lower($1)", [email])).rows[0];
    if (!u) return null;
    await p.query(
      `INSERT INTO shares (doc_id, user_id, role) VALUES ($1,$2,$3)
       ON CONFLICT (doc_id, user_id) DO UPDATE SET role=$3`, [docId, u.id, role]);
    return u;
  }
  const db = await readFile();
  const u = db.users.find((x) => x.email.toLowerCase() === email.toLowerCase());
  if (!u) return null;
  const i = db.shares.findIndex((s) => s.docId === docId && s.userId === u.id);
  if (i >= 0) db.shares[i].role = role; else db.shares.push({ docId, userId: u.id, role });
  await writeFile(db);
  return u;
}

export async function sharesFor(docId: string): Promise<Share[]> {
  return (await docShares(docId)).map(({ docId: d, userId, role }) => ({ docId: d, userId, role }));
}

function mapDoc(r: Record<string, unknown>): Doc {
  return {
    id: r.id as string,
    ownerId: (r.owner_id ?? r.ownerId) as string,
    title: r.title as string,
    content: r.content as string,
    createdAt: String(r.created_at ?? r.createdAt),
    updatedAt: String(r.updated_at ?? r.updatedAt),
  };
}
