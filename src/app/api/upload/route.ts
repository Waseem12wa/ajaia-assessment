import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createDoc } from "@/lib/db";
import { textToHtml } from "@/lib/markdown";

const OK = new Set([".txt", ".md", ".markdown", ".docx"]);
const MAX = 2 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = file.name.toLowerCase().match(/\.\w+$/)?.[0] ?? "";
  if (!OK.has(ext))
    return NextResponse.json({ error: "Unsupported format — use .txt, .md or .docx" }, { status: 415 });
  if (file.size > MAX)
    return NextResponse.json({ error: "File too large (max 2 MB)" }, { status: 413 });

  let html: string;
  if (ext === ".docx") {
    try {
      const mammoth = await import("mammoth");
      const buf = Buffer.from(await file.arrayBuffer());
      const { value } = await mammoth.convertToHtml({ buffer: buf });
      html = value;
    } catch {
      return NextResponse.json({ error: "Could not parse .docx file" }, { status: 422 });
    }
  } else {
    html = textToHtml(await file.text());
  }

  const title = file.name.replace(/\.\w+$/, "");
  const doc = await createDoc(user.id, title.slice(0, 200), html || "<p></p>", file.name);
  return NextResponse.json({ doc }, { status: 201 });
}
