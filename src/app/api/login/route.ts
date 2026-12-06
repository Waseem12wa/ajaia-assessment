import { NextRequest, NextResponse } from "next/server";
import { listUsers } from "@/lib/db";

export async function POST(req: NextRequest) {
  const { email } = await req.json();
  const user = (await listUsers()).find((u) => u.email === email);
  if (!user) return NextResponse.json({ error: "Unknown user" }, { status: 401 });
  const res = NextResponse.json({ user });
  res.cookies.set("uid", user.id, { httpOnly: true, sameSite: "lax", path: "/" });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set("uid", "", { maxAge: 0, path: "/" });
  return res;
}
