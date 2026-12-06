import { cookies } from "next/headers";
import { getSessionUser } from "./db";
import type { User } from "./types";

export const SESSION_COOKIE = "sid";
export const COOKIE_OPTS = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: 7 * 24 * 3600,
};

export async function currentUser(): Promise<User | null> {
  const sid = cookies().get(SESSION_COOKIE)?.value;
  if (!sid) return null;
  return getSessionUser(sid);
}
