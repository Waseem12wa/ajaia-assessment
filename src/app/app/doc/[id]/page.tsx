"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { htmlToMarkdown } from "@/lib/markdown";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });
const ShareModal = dynamic(() => import("@/components/ShareModal"), { ssr: false });
const UserMenu = dynamic(() => import("@/components/UserMenu"), { ssr: false });

interface Share { userId: string; email: string; name: string; role: string }

const MI = (d: React.ReactNode) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);

export default function DocPage({ params }: { params: { id: string } }) {
  const [me, setMe] = useState<{ name: string; email: string } | null>(null);
  const [doc, setDoc] = useState<{ id: string; title: string; content: string; updatedAt?: string } | null>(null);
  const [access, setAccess] = useState("");
  const [trashed, setTrashed] = useState(false);
  const [starred, setStarred] = useState(false);
  const [shares, setShares] = useState<Share[]>([]);
  const [title, setTitle] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved">("saved");
  const [err, setErr] = useState("");
  const [showShare, setShowShare] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef<string>("");

  const updateStats = (html: string) => {
    const text = html.replace(/<[^>]+>/g, " ").replace(/&\w+;/g, " ").trim();
    setStats({ words: text ? text.split(/\s+/).length : 0, chars: text.length });
  };

  const load = useCallback(async () => {
    const [meR, r, docsR] = await Promise.all([
      fetch("/api/me"), fetch("/api/docs/" + params.id), fetch("/api/docs"),
    ]);
    const meData = await meR.json();
    if (!meData.user) { location.href = "/login"; return; }
    setMe(meData.user);
    if (!r.ok) { setErr((await r.json()).error || "Cannot open document"); return; }
    const d = await r.json();
    setDoc(d.doc); setAccess(d.access); setShares(d.shares); setTitle(d.doc.title);
    setTrashed(!!d.trashed);
    lastSaved.current = d.doc.content;
    updateStats(d.doc.content);
    if (docsR.ok) {
      const all = await docsR.json();
      const item = [...(all.owned ?? []), ...(all.shared ?? [])].find((x: { id: string }) => x.id === params.id);
      setStarred(!!item?.starred);
    }
  }, [params.id]);

  useEffect(() => { load(); }, [load]);

  const editable = !trashed && (access === "owner" || access === "editor");

  const persist = useCallback(async (html: string) => {
    setSaveState("saving");
    const r = await fetch("/api/docs/" + params.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: html }),
    });
    if (r.ok) { lastSaved.current = html; setSaveState("saved"); }
    else { setSaveState("unsaved"); toast("Save failed — will retry on next edit", "error"); }
  }, [params.id]);

  const onChange = useCallback((html: string) => {
    updateStats(html);
    if (html === lastSaved.current) return;
    setSaveState("unsaved");
    pending.current = html;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const h = pending.current;
      pending.current = null;
      if (h !== null) persist(h);
    }, 900);
  }, [persist]);

  // Ctrl+S → flush now; flush on unload
  useEffect(() => {
    const flush = () => {
      if (timer.current) clearTimeout(timer.current);
      if (pending.current === null) return;
      const h = pending.current; pending.current = null;
      fetch("/api/docs/" + params.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: h }), keepalive: true,
      }).then((r) => r.ok && (lastSaved.current = h, setSaveState("saved")));
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); flush(); }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", flush);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("beforeunload", flush); };
  }, [params.id]);

  const rename = async (value: string) => {
    const t = value.trim() || "Untitled document";
    if (t === doc?.title) { setTitle(t); return; }
    const r = await fetch("/api/docs/" + params.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }),
    });
    if (r.ok) { setDoc((d) => d && { ...d, title: t }); setTitle(t); }
    else { toast((await r.json()).error, "error"); setTitle(doc?.title ?? t); }
  };

  const toggleStar = async () => {
    setStarred((s) => !s);
    const r = await fetch(`/api/docs/${params.id}/star`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ starred: !starred }),
    });
    if (!r.ok) { setStarred(starred); toast("Could not update star", "error"); }
  };

  const duplicate = async () => {
    const r = await fetch(`/api/docs/${params.id}/duplicate`, { method: "POST" });
    const d = await r.json();
    if (!r.ok) toast(d.error, "error");
    else { toast("Duplicated to your documents"); location.href = "/app/doc/" + d.doc.id; }
  };

  const exportMd = () => {
    if (!doc) return;
    const md = `# ${doc.title}\n\n` + htmlToMarkdown(pending.current ?? doc.content);
    const blob = new Blob([md], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = doc.title.replace(/[^\w\- ]+/g, "").trim() + ".md";
    a.click();
    URL.revokeObjectURL(a.href);
    toast("Exported as Markdown");
  };

  const trash = async () => {
    const r = await fetch("/api/docs/" + params.id, { method: "DELETE" });
    if (!r.ok) { toast((await r.json()).error, "error"); return; }
    toast("Moved to trash");
    location.href = "/app";
  };

  const restore = async () => {
    const r = await fetch("/api/docs/" + params.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trash: false }),
    });
    if (r.ok) { setTrashed(false); toast("Restored"); }
    else toast((await r.json()).error, "error");
  };

  if (err)
    return (
      <div className="page-state">
        <span className="e-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="10" /><path d="M12 8v4m0 4h.01" />
          </svg>
        </span>
        <h2>{err === "Not found" ? "Document not found" : "Cannot open document"}</h2>
        <p className="muted">You don't have access, or it may have been deleted.</p>
        <a className="btn" href="/app">Back to documents</a>
      </div>
    );
  if (!doc) return <div className="page-state"><div className="spinner" /></div>;

  return (
    <div>
      <header className="doc-top">
        <a className="btn icon ghost" href="/app" title="Back to documents">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 18-6-6 6-6" />
          </svg>
        </a>
        <input
          className="title-input" value={title} disabled={access !== "owner" || trashed}
          title={access === "owner" ? "Click to rename" : doc.title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={(e) => access === "owner" && rename(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        />
        <button className={"btn icon ghost star-toggle" + (starred ? " starred" : "")} onClick={toggleStar} title={starred ? "Unstar" : "Star"}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill={starred ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z" />
          </svg>
        </button>
        <span className={"badge " + (access === "owner" ? "owner" : access === "viewer" ? "viewer" : "")}>
          {access === "owner" ? "Owner" : access === "editor" ? "Can edit" : "View only"}
        </span>
        <div className="doc-top-right">
          <span className={"save-status " + (saveState === "saving" ? "saving" : saveState === "saved" ? "saved" : "")}>
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "All changes saved" : "Unsaved changes"}
          </span>
          {access === "owner" && !trashed && (
            <button className="btn primary sm" onClick={() => setShowShare(true)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
              </svg>
              Share
            </button>
          )}
          <div className="menu-wrap" onClick={(e) => e.stopPropagation()}>
            <button className={"btn icon" + (menuOpen ? " open" : "")} onClick={() => setMenuOpen(!menuOpen)} title="More">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="12" cy="19" r="1.7" /></svg>
            </button>
            {menuOpen && (
              <div className="menu">
                <button className="menu-item" onClick={() => { setMenuOpen(false); duplicate(); }}>
                  {MI(<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>)} Duplicate
                </button>
                <button className="menu-item" onClick={() => { setMenuOpen(false); exportMd(); }}>
                  {MI(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></>)} Export as Markdown
                </button>
                {access === "owner" && !trashed && (
                  <button className="menu-item danger" onClick={() => { setMenuOpen(false); trash(); }}>
                    {MI(<><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>)} Move to trash
                  </button>
                )}
              </div>
            )}
          </div>
          {me && <UserMenu user={me} />}
        </div>
      </header>

      {trashed && (
        <div className="trash-banner">
          <span>This document is in the trash — it's read-only until restored.</span>
          <button className="btn sm" onClick={restore}>Restore</button>
        </div>
      )}

      <div className="editor-canvas">
        <div className="sheet-wrap">
          <div className="sheet">
            <Editor content={doc.content} editable={editable} onChange={onChange} />
            <div className="sheet-foot">
              <span>{stats.words} words · {stats.chars} characters</span>
              <span>{doc.updatedAt ? "Edited " + new Date(doc.updatedAt).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""}</span>
            </div>
          </div>
        </div>
      </div>

      {showShare && access === "owner" && (
        <ShareModal docId={doc.id} shares={shares} onChange={setShares} onClose={() => setShowShare(false)} />
      )}
    </div>
  );
}
