import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { listUsers } from "@/lib/db";

export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  return NextResponse.json({ users: await listUsers() });
}
