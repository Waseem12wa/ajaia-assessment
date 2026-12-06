import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { canView, resolveAccess } from "@/lib/access";
import { docShares, getDoc, setStar } from "@/lib/db";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  const access = resolveAccess(doc, await docShares(params.id), user.id);
  if (!doc || !canView(access)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const { starred } = await req.json().catch(() => ({}));
  await setStar(user.id, doc.id, starred !== false);
  return NextResponse.json({ ok: true, starred: starred !== false });
}
