import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { createDoc } from "@/lib/db";

const OK = new Set([".txt", ".md", ".markdown"]);
const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function POST(req: NextRequest) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file" }, { status: 400 });
  const ext = file.name.toLowerCase().match(/\.\w+$/)?.[0] ?? "";
  if (!OK.has(ext))
    return NextResponse.json({ error: "Unsupported type — .txt and .md only" }, { status: 415 });
  if (file.size > 512 * 1024)
    return NextResponse.json({ error: "File too large (max 512 KB)" }, { status: 413 });
  const text = await file.text();
  // Markdown headings/lists map to simple HTML; everything else becomes paragraphs.
  const html = text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .map((l) => {
      if (/^##\s/.test(l)) return `<h2>${esc(l.slice(3))}</h2>`;
      if (/^#\s/.test(l)) return `<h1>${esc(l.slice(2))}</h1>`;
      if (/^[-*]\s/.test(l)) return `<ul><li>${esc(l.slice(2))}</li></ul>`;
      return l ? `<p>${esc(l)}</p>` : "";
    })
    .join("")
    .replace(/<\/ul><ul>/g, "");
  const title = file.name.replace(/\.\w+$/, "");
  const doc = await createDoc(user.id, title, html || "<p></p>");
  return NextResponse.json({ doc }, { status: 201 });
}
