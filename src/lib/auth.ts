import { cookies } from "next/headers";
import { listUsers } from "./db";

export async function currentUser() {
  const id = cookies().get("uid")?.value;
  if (!id) return null;
  return (await listUsers()).find((u) => u.id === id) ?? null;
}
