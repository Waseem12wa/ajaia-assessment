import { describe, expect, it } from "vitest";
import { canEdit, canView, resolveAccess } from "../src/lib/access";
import type { Doc, Share } from "../src/lib/types";

const doc: Doc = { id: "d1", ownerId: "u1", title: "t", content: "", createdAt: "", updatedAt: "" };
const shares: Share[] = [
  { docId: "d1", userId: "u2", role: "editor" },
  { docId: "d1", userId: "u3", role: "viewer" },
];

describe("resolveAccess", () => {
  it("grants owner full access", () => {
    expect(resolveAccess(doc, shares, "u1")).toBe("owner");
  });
  it("resolves share roles", () => {
    expect(resolveAccess(doc, shares, "u2")).toBe("editor");
    expect(resolveAccess(doc, shares, "u3")).toBe("viewer");
  });
  it("denies strangers and anonymous users", () => {
    expect(resolveAccess(doc, shares, "u9")).toBeNull();
    expect(resolveAccess(doc, shares, null)).toBeNull();
  });
  it("returns null for missing docs", () => {
    expect(resolveAccess(null, shares, "u1")).toBeNull();
  });
});

describe("permission predicates", () => {
  it("only owner/editor can edit", () => {
    expect(canEdit("owner")).toBe(true);
    expect(canEdit("editor")).toBe(true);
    expect(canEdit("viewer")).toBe(false);
    expect(canEdit(null)).toBe(false);
  });
  it("any resolved access can view", () => {
    expect(canView("viewer")).toBe(true);
    expect(canView(null)).toBe(false);
  });
});
