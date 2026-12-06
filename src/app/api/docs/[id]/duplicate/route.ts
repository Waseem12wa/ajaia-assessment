import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canView, resolveAccess } from "@/lib/access";
import { docShares, duplicateDoc, getDoc } from "@/lib/db";

export async function POST(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !canView(access) || doc.deletedAt)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const copy = await duplicateDoc(doc.id, user.id);
  return NextResponse.json({ doc: copy }, { status: 201 });
}
