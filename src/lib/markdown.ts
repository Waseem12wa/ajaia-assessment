const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Convert plain text / markdown-ish input to editor HTML. Pure — unit-tested. */
export function textToHtml(text: string): string {
  return text
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .map((l) => {
      if (/^###\s/.test(l)) return `<h3>${esc(l.slice(4))}</h3>`;
      if (/^##\s/.test(l)) return `<h2>${esc(l.slice(3))}</h2>`;
      if (/^#\s/.test(l)) return `<h1>${esc(l.slice(2))}</h1>`;
      const m = l.match(/^\s*(\d+)\.\s+(.*)/);
      if (m) return `<ol><li>${esc(m[2])}</li></ol>`;
      if (/^[-*]\s/.test(l)) return `<ul><li>${esc(l.slice(2))}</li></ul>`;
      if (/^>\s?/.test(l)) return `<blockquote><p>${esc(l.replace(/^>\s?/, ""))}</p></blockquote>`;
      return l ? `<p>${esc(l)}</p>` : "";
    })
    .join("")
    .replace(/<\/ul><ul>/g, "")
    .replace(/<\/ol><ol>/g, "")
    .replace(/<\/blockquote><blockquote>/g, "");
}

/** Convert editor HTML back to markdown-ish text for export. Pure — unit-tested. */
export function htmlToMarkdown(html: string): string {
  let s = html;
  s = s.replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, (_, c) => `# ${inline(c)}\n\n`);
  s = s.replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, (_, c) => `## ${inline(c)}\n\n`);
  s = s.replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, (_, c) => `### ${inline(c)}\n\n`);
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, c) =>
    strip(c).split("\n").map((l) => `> ${l}`).join("\n") + "\n\n");
  s = s.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, c) => `- ${inline(c)}\n`);
  s = s.replace(/<\/?(ul|ol)[^>]*>/gi, "\n");
  s = s.replace(/<hr[^>]*>/gi, "\n---\n\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");
  s = s.replace(/<\/p>/gi, "\n\n");
  s = inline(s);
  return s.replace(/\n{3,}/g, "\n\n").trim() + "\n";
}

function inline(s: string): string {
  return s
    .replace(/<(strong|b)>([\s\S]*?)<\/\1>/gi, "**$2**")
    .replace(/<(em|i)>([\s\S]*?)<\/\1>/gi, "*$2*")
    .replace(/<u>([\s\S]*?)<\/u>/gi, "$1")
    .replace(/<s>([\s\S]*?)<\/s>/gi, "~~$1~~")
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, "[$2]($1)")
    .replace(/<code>([\s\S]*?)<\/code>/gi, "`$1`")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

function strip(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
