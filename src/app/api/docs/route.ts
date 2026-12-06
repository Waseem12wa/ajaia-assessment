import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createDoc, docsFor } from "@/lib/db";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json(await docsFor(user.id));
}

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { title, content } = await req.json().catch(() => ({}));
  const doc = await createDoc(user.id, (title || "Untitled document").slice(0, 200), content ?? "");
  return NextResponse.json({ doc }, { status: 201 });
}
