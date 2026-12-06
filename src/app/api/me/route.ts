import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { updateUserName } from "@/lib/db";

export async function GET() {
  return NextResponse.json({ user: await currentUser() });
}

export async function PATCH(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { name } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !name.trim())
    return NextResponse.json({ error: "Name required" }, { status: 400 });
  await updateUserName(user.id, name);
  return NextResponse.json({ ok: true });
}
