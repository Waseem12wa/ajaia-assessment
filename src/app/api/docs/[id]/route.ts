import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canEdit, resolveAccess } from "@/lib/access";
import { deleteDoc, docShares, getDoc, setDocTrashed, touchView, updateDoc } from "@/lib/db";

type Params = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !access) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const trashed = !!doc.deletedAt;
  if (trashed && access !== "owner") return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!trashed) await touchView(user.id, doc.id);
  return NextResponse.json({
    doc, access, trashed,
    shares: access === "owner" ? await docShares(doc.id) : [],
  });
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !access) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const body = await req.json().catch(() => ({}));

  // trash / restore — owner only
  if (typeof body.trash === "boolean") {
    if (access !== "owner") return NextResponse.json({ error: "Only the owner can move to trash" }, { status: 403 });
    await setDocTrashed(doc.id, user.id, body.trash);
    return NextResponse.json({ ok: true, trashed: body.trash });
  }

  if (doc.deletedAt) return NextResponse.json({ error: "Restore the document first" }, { status: 409 });
  if (!canEdit(access)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { title, content } = body;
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
  const doc = await getDoc(params.id);
  if (!doc || doc.ownerId !== user.id)
    return NextResponse.json({ error: "Only the owner can delete" }, { status: 403 });
  // First delete moves to trash; deleting a trashed doc removes it permanently.
  if (doc.deletedAt) {
    await deleteDoc(params.id, user.id);
    return NextResponse.json({ ok: true, deleted: true });
  }
  await setDocTrashed(params.id, user.id, true);
  return NextResponse.json({ ok: true, trashed: true });
}
