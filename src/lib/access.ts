import type { Doc, Share, Role } from "./types";

/** Resolve a user's access level to a document. Pure — unit-tested. */
export function resolveAccess(
  doc: Doc | null,
  shares: Share[],
  userId: string | null
): "owner" | Role | null {
  if (!doc || !userId) return null;
  if (doc.ownerId === userId) return "owner";
  const share = shares.find((s) => s.docId === doc.id && s.userId === userId);
  return share ? share.role : null;
}

export const canEdit = (a: string | null) => a === "owner" || a === "editor";
export const canView = (a: string | null) => a !== null;
