"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { avatarColor, initials, timeAgo } from "@/lib/ui";
import { toast } from "@/lib/toast";

const UserMenu = dynamic(() => import("@/components/UserMenu"), { ssr: false });

interface User { id: string; email: string; name: string }
interface DocItem {
  id: string; title: string; updatedAt: string;
  shareRole?: string; ownerName?: string; ownerEmail?: string;
}

const DOC_ICON = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h5" />
  </svg>
);

export default function Dashboard() {
  const [me, setMe] = useState<User | null | undefined>(undefined);
  const [owned, setOwned] = useState<DocItem[]>([]);
  const [shared, setShared] = useState<DocItem[]>([]);
  const [tab, setTab] = useState<"mine" | "shared">("mine");
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [meR, dR] = await Promise.all([fetch("/api/me"), fetch("/api/docs")]);
    const meData = await meR.json();
    setMe(meData.user);
    if (!meData.user) { location.href = "/login"; return; }
    if (dR.ok) {
      const d = await dR.json();
      setOwned(d.owned); setShared(d.shared);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    const r = await fetch("/api/docs", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Untitled document" }),
    });
    if (r.ok) location.href = "/app/doc/" + (await r.json()).doc.id;
    else toast("Could not create document", "error");
  };

  const upload = async (f: File) => {
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await r.json();
    if (!r.ok) toast(d.error || "Upload failed", "error");
    else { toast(`Imported "${d.doc.title}"`); location.href = "/app/doc/" + d.doc.id; }
    if (fileRef.current) fileRef.current.value = "";
  };

  const submitRename = async (id: string) => {
    const t = renameText.trim();
    setRenaming(null);
    if (!t) return;
    const r = await fetch("/api/docs/" + id, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }),
    });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast("Renamed"); load(); }
  };

  const del = async (id: string) => {
    if (confirmDel !== id) { setConfirmDel(id); setTimeout(() => setConfirmDel((c) => (c === id ? null : c)), 2500); return; }
    setConfirmDel(null);
    const r = await fetch("/api/docs/" + id, { method: "DELETE" });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast("Document deleted"); load(); }
  };

  if (me === undefined)
    return <div className="page-state"><div className="spinner" /></div>;
  if (!me) return null;

  const docs = tab === "mine" ? owned : shared;
  const filtered = docs.filter((d) => d.title.toLowerCase().includes(query.toLowerCase()));

  const NavIcons = {
    doc: DOC_ICON,
    share: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" />
        <path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" />
      </svg>
    ),
  };

  const DocCard = ({ d, mine }: { d: DocItem; mine: boolean }) => (
    <a className="card doc-card" href={"/app/doc/" + d.id}>
      <div className="doc-card-top">
        <span className="doc-icon">{DOC_ICON}</span>
        {renaming === d.id ? (
          <input
            className="input" style={{ padding: "4px 8px", fontSize: 14 }} autoFocus
            defaultValue={d.title} onClick={(e) => e.preventDefault()}
            onChange={(e) => setRenameText(e.target.value)}
            onBlur={() => submitRename(d.id)}
            onKeyDown={(e) => { if (e.key === "Enter") submitRename(d.id); if (e.key === "Escape") setRenaming(null); }}
          />
        ) : <h3>{d.title}</h3>}
      </div>
      <div className="meta">
        <div className="owner-row">
          <span className="avatar" style={{ background: avatarColor(d.ownerName || me.name) }}>
            {initials(d.ownerName || me.name)}
          </span>
          <span className="muted">{mine ? "Edited " : `${d.ownerName || "Owner"} · `}{timeAgo(d.updatedAt)}</span>
        </div>
        <div className="doc-actions" onClick={(e) => e.preventDefault()}>
          {mine ? (
            <>
              <button className="btn icon" title="Rename" onClick={() => { setRenaming(d.id); setRenameText(d.title); }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                </svg>
              </button>
              <button className={"btn icon danger" + (confirmDel === d.id ? " confirm" : "")}
                title={confirmDel === d.id ? "Click again to confirm" : "Delete"} onClick={() => del(d.id)}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            </>
          ) : <span className={`badge ${d.shareRole === "viewer" ? "viewer" : ""}`}>{d.shareRole === "viewer" ? "View only" : "Can edit"}</span>}
        </div>
      </div>
    </a>
  );

  const sidebar = (
    <aside className="sidebar">
      <a className="brand" href="/app"><span className="brand-mark">A</span>Ajaia Docs</a>
      <button className="btn primary" style={{ width: "100%", justifyContent: "center" }} onClick={create}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
        New document
      </button>
      <button className="btn" style={{ width: "100%", justifyContent: "center", marginTop: 8 }} onClick={() => fileRef.current?.click()}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" />
        </svg>
        Import file
      </button>
      <nav className="side-nav">
        <button className={"side-item" + (tab === "mine" ? " active" : "")} onClick={() => setTab("mine")}>
          {NavIcons.doc} My documents <span className="count">{owned.length}</span>
        </button>
        <button className={"side-item" + (tab === "shared" ? " active" : "")} onClick={() => setTab("shared")}>
          {NavIcons.share} Shared with me <span className="count">{shared.length}</span>
        </button>
      </nav>
      <div className="side-foot"><UserMenu user={me} /></div>
    </aside>
  );

  return (
    <div className="shell">
      {sidebar}
      <div className="mobile-top">
        <a className="brand" href="/app"><span className="brand-mark">A</span>Ajaia Docs</a>
        <UserMenu user={me} />
      </div>

      <main className="main">
        <div className="main-inner">
          <div className="dash-head">
            <h1>{tab === "mine" ? "My documents" : "Shared with me"}</h1>
          </div>

          <div className="search-wrap">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" />
            </svg>
            <input className="input" placeholder="Search documents…" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>

          <input ref={fileRef} type="file" accept=".txt,.md,.markdown" hidden
            onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />

          {/* mobile action row */}
          <div style={{ display: "flex", gap: 8, marginBottom: 18 }} className="mob-actions">
            <style>{`@media (min-width: 861px){ .mob-actions{ display:none!important } .mobile-top{display:none!important} }`}</style>
            <button className="btn primary sm" onClick={create}>+ New document</button>
            <button className="btn sm" onClick={() => fileRef.current?.click()}>Import file</button>
          </div>

          {filtered.length === 0 ? (
            <div className="card empty">
              <span className="e-icon">{DOC_ICON}</span>
              <h3>{query ? "No matching documents" : tab === "mine" ? "No documents yet" : "Nothing shared with you"}</h3>
              <p>{query ? "Try a different search." : tab === "mine" ? "Create your first document or import a .txt / .md file." : "Documents teammates share with you appear here."}</p>
            </div>
          ) : (
            <div className="doc-grid">
              {filtered.map((d) => <DocCard key={d.id} d={d} mine={tab === "mine"} />)}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
