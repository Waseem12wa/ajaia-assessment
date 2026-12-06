import { NextRequest, NextResponse } from "next/server";
import { COOKIE_OPTS, SESSION_COOKIE } from "@/lib/auth";
import { createSession, findUserAuth } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || typeof password !== "string")
    return NextResponse.json({ error: "Email and password required" }, { status: 400 });
  const account = await findUserAuth(email);
  if (!account || !verifyPassword(password, account.passwordHash))
    return NextResponse.json({ error: "Incorrect email or password" }, { status: 401 });
  const token = await createSession(account.id);
  const res = NextResponse.json({ user: { id: account.id, email: account.email, name: account.name } });
  res.cookies.set(SESSION_COOKIE, token, COOKIE_OPTS);
  return res;
}
