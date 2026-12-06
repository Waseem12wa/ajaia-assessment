import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth";
import { deleteSession } from "@/lib/db";

export async function POST() {
  const sid = cookies().get(SESSION_COOKIE)?.value;
  if (sid) await deleteSession(sid);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, "", { maxAge: 0, path: "/" });
  return res;
}
