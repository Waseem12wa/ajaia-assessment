import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { promises as fsp } from "fs";
import os from "os";
import path from "path";

// Point the file store at a temp file BEFORE importing the db module.
const tmpFile = path.join(os.tmpdir(), `ajaia-test-${Date.now()}.json`);
process.env.AJAIA_DB_FILE = tmpFile;
delete process.env.DATABASE_URL;
delete process.env.POSTGRES_URL;

const db = await import("../src/lib/db");
const { hashPassword, verifyPassword } = await import("../src/lib/password");
const { resolveAccess } = await import("../src/lib/access");

beforeAll(async () => { await fsp.rm(tmpFile, { force: true }); });
afterAll(async () => { await fsp.rm(tmpFile, { force: true }); });

describe("file-backed store", () => {
  it("creates users and authenticates sessions", async () => {
    const u = await db.createUser("test@x.dev", "Test User", hashPassword("secret123"));
    expect(u).not.toBe("exists");
    if (u === "exists") return;
    const dup = await db.createUser("TEST@x.dev", "Dup", hashPassword("secret123"));
    expect(dup).toBe("exists");

    const auth = await db.findUserAuth("test@x.dev");
    expect(auth && verifyPassword("secret123", auth.passwordHash)).toBe(true);
    expect(auth && verifyPassword("wrong", auth.passwordHash)).toBe(false);

    const token = await db.createSession(u.id);
    expect((await db.getSessionUser(token))?.email).toBe("test@x.dev");
    await db.deleteSession(token);
    expect(await db.getSessionUser(token)).toBeNull();
  });

  it("persists docs and enforces share roles", async () => {
    const doc = await db.createDoc("u1", "Spec", "<p>hello</p>");
    expect((await db.getDoc(doc.id))?.content).toBe("<p>hello</p>");

    await db.shareDoc(doc.id, "bob@ajaia.dev", "editor");
    const shares = await db.sharesFor(doc.id);
    expect(resolveAccess(doc, shares, "u2")).toBe("editor");
    expect(resolveAccess(doc, shares, "u3")).toBeNull();
    expect(resolveAccess(doc, shares, "u1")).toBe("owner");
  });

  it("trash hides docs; restore brings them back", async () => {
    const doc = await db.createDoc("u1", "Trash me", "<p>x</p>");
    await db.setDocTrashed(doc.id, "u1", true);
    const { owned, trash } = await db.docsFor("u1");
    expect(owned.find((d) => d.id === doc.id)).toBeUndefined();
    expect(trash.find((d) => d.id === doc.id)).toBeTruthy();
    await db.setDocTrashed(doc.id, "u1", false);
    expect((await db.docsFor("u1")).owned.find((d) => d.id === doc.id)).toBeTruthy();
  });

  it("stars and recents behave per-user", async () => {
    const doc = await db.createDoc("u1", "Star me", "<p>s</p>");
    await db.setStar("u1", doc.id, true);
    await db.touchView("u1", doc.id);
    const { owned, recent } = await db.docsFor("u1");
    expect(owned.find((d) => d.id === doc.id)?.starred).toBe(true);
    expect(recent[0]?.id).toBe(doc.id);
    // bob doesn't inherit alice's star
    const bob = await db.docsFor("u2");
    expect(bob.owned.find((d) => d.id === doc.id)).toBeUndefined();
  });
});
