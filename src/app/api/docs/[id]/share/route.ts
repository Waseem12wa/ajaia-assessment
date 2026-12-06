import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { docShares, getDoc, shareDoc, unshareDoc } from "@/lib/db";
import type { Role } from "@/lib/types";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  if (!doc || doc.ownerId !== user.id) return NextResponse.json({ error: "Only the owner can share" }, { status: 403 });
  const { email, role } = await req.json().catch(() => ({}));
  if (!email || typeof email !== "string" || !email.includes("@"))
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  if (email.toLowerCase() === user.email.toLowerCase())
    return NextResponse.json({ error: "You own this document already" }, { status: 400 });
  const target = await shareDoc(doc.id, email.trim(), (role === "viewer" ? "viewer" : "editor") as Role);
  if (!target)
    return NextResponse.json({ error: "No account with that email" }, { status: 404 });
  return NextResponse.json({ shares: await docShares(doc.id) });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const doc = await getDoc(params.id);
  if (!doc || doc.ownerId !== user.id) return NextResponse.json({ error: "Only the owner can manage sharing" }, { status: 403 });
  const { userId } = await req.json().catch(() => ({}));
  if (typeof userId !== "string" || !userId)
    return NextResponse.json({ error: "userId required" }, { status: 400 });
  await unshareDoc(doc.id, userId);
  return NextResponse.json({ shares: await docShares(doc.id) });
}
