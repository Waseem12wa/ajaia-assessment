import { NextRequest, NextResponse } from "next/server";
import { COOKIE_OPTS, SESSION_COOKIE } from "@/lib/auth";
import { createSession, createUser } from "@/lib/db";
import { hashPassword } from "@/lib/password";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const { name, email, password } = await req.json().catch(() => ({}));
  if (typeof name !== "string" || !name.trim())
    return NextResponse.json({ error: "Name required" }, { status: 400 });
  if (typeof email !== "string" || !EMAIL_RE.test(email.trim()))
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  if (typeof password !== "string" || password.length < 8)
    return NextResponse.json({ error: "Password must be at least 8 characters" }, { status: 400 });
  const user = await createUser(email, name, hashPassword(password));
  if (user === "exists")
    return NextResponse.json({ error: "An account with that email already exists" }, { status: 409 });
  const token = await createSession(user.id);
  const res = NextResponse.json({ user }, { status: 201 });
  res.cookies.set(SESSION_COOKIE, token, COOKIE_OPTS);
  return res;
}
