import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canEdit, resolveAccess } from "@/lib/access";
import { deleteDoc, docShares, getDoc, updateDoc } from "@/lib/db";

type Params = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ doc, access, shares: access === "owner" ? await docShares(doc.id) : [] });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !canEdit(access)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { title, content } = await req.json().catch(() => ({}));
  // Only the owner may rename; owner + editors may edit content.
  if (title !== undefined && access !== "owner")
    return NextResponse.json({ error: "Only the owner can rename" }, { status: 403 });
  await updateDoc(doc.id, {
    ...(title !== undefined ? { title: String(title).slice(0, 200) || "Untitled document" } : {}),
    ...(content !== undefined ? { content: String(content).slice(0, 500_000) } : {}),
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  if (!(await deleteDoc(params.id, user.id)))
    return NextResponse.json({ error: "Only the owner can delete" }, { status: 403 });
  return NextResponse.json({ ok: true });
}
