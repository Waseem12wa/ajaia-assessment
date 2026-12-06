"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });
const ShareModal = dynamic(() => import("@/components/ShareModal"), { ssr: false });
const UserMenu = dynamic(() => import("@/components/UserMenu"), { ssr: false });

interface Share { userId: string; email: string; name: string; role: string }

export default function DocPage({ params }: { params: { id: string } }) {
  const [me, setMe] = useState<{ name: string; email: string } | null>(null);
  const [doc, setDoc] = useState<{ id: string; title: string; content: string; updatedAt?: string } | null>(null);
  const [stats, setStats] = useState({ words: 0, chars: 0 });
  const [access, setAccess] = useState("");
  const [shares, setShares] = useState<Share[]>([]);
  const [title, setTitle] = useState("");
  const [saveState, setSaveState] = useState<"saved" | "saving" | "unsaved">("saved");
  const [err, setErr] = useState("");
  const [showShare, setShowShare] = useState(false);
  const pending = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSaved = useRef<string>("");

  const load = useCallback(async () => {
    const [meR, r] = await Promise.all([fetch("/api/me"), fetch("/api/docs/" + params.id)]);
    const meData = await meR.json();
    if (!meData.user) { location.href = "/login"; return; }
    setMe(meData.user);
    if (!r.ok) { setErr((await r.json()).error || "Cannot open document"); return; }
    const d = await r.json();
    setDoc(d.doc); setAccess(d.access); setShares(d.shares); setTitle(d.doc.title);
    lastSaved.current = d.doc.content;
    updateStats(d.doc.content);
  }, [params.id]);

  useEffect(() => { load(); }, [load]);

  const editable = access === "owner" || access === "editor";

  const persist = useCallback(async (html: string) => {
    setSaveState("saving");
    const r = await fetch("/api/docs/" + params.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: html }),
    });
    if (r.ok) { lastSaved.current = html; setSaveState("saved"); }
    else { setSaveState("unsaved"); toast("Save failed", "error"); }
  }, [params.id]);

  const updateStats = (html: string) => {
    const text = html.replace(/<[^>]+>/g, " ").replace(/&\w+;/g, " ").trim();
    const words = text ? text.split(/\s+/).length : 0;
    setStats({ words, chars: text.length });
  };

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

  // flush pending save when leaving the page
  useEffect(() => {
    const flush = () => {
      if (pending.current === null) return;
      const h = pending.current; pending.current = null;
      fetch("/api/docs/" + params.id, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: h }), keepalive: true,
      });
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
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
          className="title-input" value={title} disabled={access !== "owner"}
          title={access === "owner" ? "Click to rename" : doc.title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={(e) => access === "owner" && rename(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        />
        <span className={"badge " + (access === "owner" ? "owner" : access === "viewer" ? "viewer" : "")}>
          {access === "owner" ? "Owner" : access === "editor" ? "Can edit" : "View only"}
        </span>
        <div className="doc-top-right">
          <span className={"save-status " + (saveState === "saving" ? "saving" : saveState === "saved" ? "saved" : "")}>
            {saveState === "saving" ? "Saving…" : saveState === "saved" ? "All changes saved" : "Unsaved changes"}
          </span>
          {access === "owner" && (
            <button className="btn primary sm" onClick={() => setShowShare(true)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
                <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
              </svg>
              Share
            </button>
          )}
          {me && <UserMenu user={me} />}
        </div>
      </header>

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
