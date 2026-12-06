"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { avatarColor, initials, timeAgo } from "@/lib/ui";
import { toast } from "@/lib/toast";

const UserMenu = dynamic(() => import("@/components/UserMenu"), { ssr: false });
import Logo from "@/components/Logo";

interface User { id: string; email: string; name: string }
interface DocItem {
  id: string; title: string; content: string; updatedAt: string;
  shareRole?: string; ownerName?: string; ownerEmail?: string;
}
interface UploadItem { id: number; name: string; pct: number; state: "up" | "done" | "err" }

const I = (d: React.ReactNode, s = 15) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const ICON = {
  doc: I(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h5" /></>),
  plus: I(<path d="M12 5v14M5 12h14" />, 16),
  upload: I(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" /></>),
  share: I(<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" /></>),
  search: I(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  grid: I(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>, 14),
  list: I(<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></>, 14),
  dots: I(<><circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none" /></>, 15),
  pen: I(<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />, 13),
  trash: I(<><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>, 13),
  open: I(<><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" /></>, 13),
  sort: I(<><path d="m3 8 4-4 4 4" /><path d="M7 4v16" /><path d="m21 16-4 4-4-4" /><path d="M17 20V4" /></>, 14),
  cloudUp: I(<><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2" /><path d="m12 12-3.5 3.5M12 12l3.5 3.5M12 12v9" /></>, 26),
  check: I(<path d="m5 13 4 4L19 7" />, 14),
};

function excerpt(html: string, max = 220): string {
  const t = html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max) + "…" : t;
}

let uploadSeq = 1;

export default function Dashboard() {
  const [me, setMe] = useState<User | null | undefined>(undefined);
  const [owned, setOwned] = useState<DocItem[]>([]);
  const [shared, setShared] = useState<DocItem[]>([]);
  const [tab, setTab] = useState<"mine" | "shared">("mine");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<"recent" | "az" | "za">("recent");
  const [sortOpen, setSortOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const dragDepth = useRef(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const renameRef = useRef<HTMLInputElement>(null);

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

  // close popovers on outside click
  useEffect(() => {
    const close = () => { setMenuFor(null); setSortOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const create = async () => {
    const r = await fetch("/api/docs", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Untitled document" }),
    });
    if (r.ok) location.href = "/app/doc/" + (await r.json()).doc.id;
    else toast("Could not create document", "error");
  };

  // real progress via XHR
  const uploadFiles = useCallback((files: FileList | File[]) => {
    for (const f of Array.from(files)) {
      const id = uploadSeq++;
      setUploads((u) => [...u, { id, name: f.name, pct: 0, state: "up" }]);
      const xhr = new XMLHttpRequest();
      xhr.open("POST", "/api/upload");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          setUploads((u) => u.map((x) => (x.id === id ? { ...x, pct: Math.round((e.loaded / e.total) * 100) } : x)));
      };
      xhr.onload = () => {
        let ok = xhr.status < 300;
        let title = f.name;
        try { title = JSON.parse(xhr.responseText).doc?.title ?? title; ok = ok && !!JSON.parse(xhr.responseText).doc; } catch { ok = false; }
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, pct: 100, state: ok ? "done" : "err" } : x)));
        if (ok) { toast(`Imported "${title}"`); load(); }
        else {
          try { toast(JSON.parse(xhr.responseText).error || "Upload failed", "error"); }
          catch { toast("Upload failed", "error"); }
        }
        setTimeout(() => setUploads((u) => u.filter((x) => x.id !== id)), ok ? 1400 : 5200);
      };
      xhr.onerror = () => {
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, state: "err" } : x)));
        toast("Upload failed", "error");
      };
      const fd = new FormData(); fd.append("file", f);
      xhr.send(fd);
    }
  }, [load]);

  // drag & drop on the whole main area
  const onDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault(); dragDepth.current++; setDragging(true);
  };
  const onDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); if (--dragDepth.current <= 0) { dragDepth.current = 0; setDragging(false); }
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); dragDepth.current = 0; setDragging(false);
    if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files);
  };

  const submitRename = async (id: string) => {
    const t = renameRef.current?.value.trim();
    setRenaming(null);
    if (!t) return;
    const r = await fetch("/api/docs/" + id, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }),
    });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast("Renamed"); load(); }
  };

  const del = async (id: string) => {
    const r = await fetch("/api/docs/" + id, { method: "DELETE" });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast("Document deleted"); load(); }
  };

  if (me === undefined)
    return <div className="page-state"><div className="spinner" /></div>;
  if (!me) return null;

  const docs = tab === "mine" ? owned : shared;
  const filtered = docs
    .filter((d) => d.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "az" ? a.title.localeCompare(b.title)
      : sort === "za" ? b.title.localeCompare(a.title)
      : b.updatedAt.localeCompare(a.updatedAt));

  const ActionTiles = tab === "mine" && !query && (
    <>
      <button className="action-tile" onClick={create}>
        <span className="a-icon">{ICON.plus}</span>
        <span className="a-title">New document</span>
        <span className="a-sub">Start with a blank page</span>
      </button>
      <button className="action-tile" onClick={() => fileRef.current?.click()}>
        <span className="a-icon">{ICON.upload}</span>
        <span className="a-title">Import file</span>
        <span className="a-sub">.txt or .md — or drop files anywhere</span>
      </button>
    </>
  );

  const CardMenu = ({ d }: { d: DocItem }) => (
    <div className="menu-wrap" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <button className={"card-menu-btn" + (menuFor === d.id ? " open" : "")}
        onClick={() => setMenuFor(menuFor === d.id ? null : d.id)} title="Actions">
        {ICON.dots}
      </button>
      {menuFor === d.id && (
        <div className="menu">
          <a className="menu-item" href={"/app/doc/" + d.id}>{ICON.open} Open</a>
          <button className="menu-item" onClick={() => { setMenuFor(null); setRenaming(d.id); setTimeout(() => renameRef.current?.focus(), 30); }}>
            {ICON.pen} Rename
          </button>
          <button className="menu-item danger" onClick={() => {
            setMenuFor(null);
            if (confirmDel === d.id) { setConfirmDel(null); del(d.id); }
            else { setConfirmDel(d.id); setTimeout(() => setConfirmDel((c) => (c === d.id ? null : c)), 3000); }
          }}>
            {ICON.trash} {confirmDel === d.id ? "Confirm delete" : "Delete"}
          </button>
        </div>
      )}
    </div>
  );

  const DocCard = ({ d, mine }: { d: DocItem; mine: boolean }) => {
    const text = excerpt(d.content);
    return (
      <a className="card doc-card" href={"/app/doc/" + d.id}>
        <div className="doc-preview">
          <div className="doc-page-thumb">
            {text ? <div className="excerpt">{text}</div> : (
              <div className="sk-lines"><i style={{ width: "55%" }} /><i style={{ width: "90%" }} /><i style={{ width: "75%" }} /><i style={{ width: "60%" }} /></div>
            )}
          </div>
        </div>
        <div className="doc-card-body">
          {renaming === d.id ? (
            <input ref={renameRef} className="input" style={{ padding: "5px 9px", fontSize: 14, marginBottom: 9 }}
              autoFocus defaultValue={d.title} onClick={(e) => e.preventDefault()}
              onBlur={() => submitRename(d.id)}
              onKeyDown={(e) => { if (e.key === "Enter") submitRename(d.id); if (e.key === "Escape") setRenaming(null); }} />
          ) : <h3 className="doc-card-title">{d.title}</h3>}
          <div className="doc-card-meta">
            <div className="left">
              <span className="avatar" style={{ background: avatarColor(d.ownerName || me.name) }}>
                {initials(d.ownerName || me.name)}
              </span>
              <span className="muted">{mine ? "Edited" : d.ownerName} · {timeAgo(d.updatedAt)}</span>
            </div>
            {mine ? <CardMenu d={d} /> : <span className={`badge ${d.shareRole === "viewer" ? "viewer" : ""}`}>{d.shareRole === "viewer" ? "View" : "Edit"}</span>}
          </div>
        </div>
      </a>
    );
  };

  const DocRow = ({ d, mine }: { d: DocItem; mine: boolean }) => (
    <a className="doc-row" href={"/app/doc/" + d.id}>
      <span className="doc-icon">{ICON.doc}</span>
      {renaming === d.id ? (
        <input ref={renameRef} className="input" style={{ maxWidth: 320, padding: "4px 9px" }} autoFocus
          defaultValue={d.title} onClick={(e) => e.preventDefault()}
          onBlur={() => submitRename(d.id)}
          onKeyDown={(e) => { if (e.key === "Enter") submitRename(d.id); if (e.key === "Escape") setRenaming(null); }} />
      ) : <span className="r-title">{d.title}</span>}
      <span className="r-owner">
        <span className="avatar" style={{ background: avatarColor(d.ownerName || me.name) }}>{initials(d.ownerName || me.name)}</span>
        <span className="muted">{mine ? "You" : d.ownerName}</span>
      </span>
      <span className="r-time">{timeAgo(d.updatedAt)}</span>
      {mine ? <CardMenu d={d} /> : <span className={`badge ${d.shareRole === "viewer" ? "viewer" : ""}`}>{d.shareRole === "viewer" ? "View" : "Edit"}</span>}
    </a>
  );

  return (
    <div className="shell">
      <aside className="sidebar">
        <a className="brand" href="/app"><Logo size={30} />Ajaia Docs</a>
        <button className="side-btn primary" onClick={create}>{ICON.plus} New document</button>
        <button className="side-btn subtle" onClick={() => fileRef.current?.click()}>{ICON.upload} Import file</button>
        <div className="side-label">Workspace</div>
        <nav className="side-nav">
          <button className={"side-item" + (tab === "mine" ? " active" : "")} onClick={() => setTab("mine")}>
            {ICON.doc} My documents <span className="count">{owned.length}</span>
          </button>
          <button className={"side-item" + (tab === "shared" ? " active" : "")} onClick={() => setTab("shared")}>
            {ICON.share} Shared with me <span className="count">{shared.length}</span>
          </button>
        </nav>
        <div className="side-foot"><UserMenu user={me} /></div>
      </aside>

      <div className="mobile-top">
        <a className="brand" href="/app"><Logo size={30} />Ajaia Docs</a>
        <UserMenu user={me} />
      </div>

      <main className="main" onDragEnter={onDragEnter} onDragLeave={onDragLeave} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <div className="main-inner">
          <div className="dash-head">
            <div>
              <h1>{tab === "mine" ? "My documents" : "Shared with me"}</h1>
              <div className="sub">{docs.length} document{docs.length === 1 ? "" : "s"}</div>
            </div>
            <div className="dash-tools">
              <div className="search-wrap">
                {ICON.search}
                <input className="input" placeholder="Search documents…" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <div className="menu-wrap" onClick={(e) => e.stopPropagation()}>
                <button className="btn" onClick={() => setSortOpen(!sortOpen)} title="Sort">
                  {ICON.sort} <span style={{ display: "inline-block", minWidth: 52 }}>{sort === "recent" ? "Recent" : sort === "az" ? "A–Z" : "Z–A"}</span>
                </button>
                {sortOpen && (
                  <div className="menu">
                    <button className="menu-item" onClick={() => { setSort("recent"); setSortOpen(false); }}>Last modified</button>
                    <button className="menu-item" onClick={() => { setSort("az"); setSortOpen(false); }}>Name A–Z</button>
                    <button className="menu-item" onClick={() => { setSort("za"); setSortOpen(false); }}>Name Z–A</button>
                  </div>
                )}
              </div>
              <div className="view-toggle">
                <button className={view === "grid" ? "active" : ""} onClick={() => setView("grid")} title="Grid view">{ICON.grid}</button>
                <button className={view === "list" ? "active" : ""} onClick={() => setView("list")} title="List view">{ICON.list}</button>
              </div>
            </div>
          </div>

          <input ref={fileRef} type="file" accept=".txt,.md,.markdown" multiple hidden
            onChange={(e) => { if (e.target.files?.length) uploadFiles(e.target.files); e.target.value = ""; }} />

          <div className="mob-actions" style={{ display: "flex", gap: 8, marginBottom: 18 }}>
            <button className="btn primary sm" onClick={create}>+ New</button>
            <button className="btn sm" onClick={() => fileRef.current?.click()}>Import</button>
            <button className={"btn sm" + (tab === "shared" ? " primary" : "")} onClick={() => setTab(tab === "mine" ? "shared" : "mine")}>
              {tab === "mine" ? `Shared (${shared.length})` : `Mine (${owned.length})`}
            </button>
          </div>

          {filtered.length === 0 && tab === "mine" && !query ? (
            <div className={view === "grid" ? "doc-grid" : ""}>
              {ActionTiles}
              <div className="card empty" style={view === "grid" ? {} : {}}>
                <span className="e-icon">{ICON.doc}</span>
                <h3>No documents yet</h3>
                <p className="muted">Create a document, or drag a .txt / .md file anywhere on this page to import it.</p>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="card empty">
              <span className="e-icon">{tab === "shared" ? ICON.share : ICON.search}</span>
              <h3>{query ? "No matches" : "Nothing shared with you"}</h3>
              <p className="muted">{query ? `No documents match "${query}".` : "Documents teammates share with your email will appear here."}</p>
            </div>
          ) : view === "grid" ? (
            <div className="doc-grid">
              {ActionTiles}
              {filtered.map((d) => <DocCard key={d.id} d={d} mine={tab === "mine"} />)}
            </div>
          ) : (
            <div className="doc-list">
              {filtered.map((d) => <DocRow key={d.id} d={d} mine={tab === "mine"} />)}
            </div>
          )}
        </div>
      </main>

      {dragging && (
        <div className="drop-overlay">
          <div className="drop-box">
            <div className="d-icon">{ICON.cloudUp}</div>
            <h3>Drop to import</h3>
            <p className="muted">.txt or .md files become editable documents</p>
          </div>
        </div>
      )}

      {uploads.length > 0 && (
        <div className="upload-panel">
          <div className="u-head">
            Importing {uploads.length} file{uploads.length > 1 ? "s" : ""}
            <button className="btn ghost icon sm" onClick={() => setUploads((u) => u.filter((x) => x.state === "up"))}>×</button>
          </div>
          {uploads.map((u) => (
            <div className="upload-item" key={u.id}>
              <div className="u-name">
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.name}</span>
                <span className="pct">{u.state === "done" ? "Done" : u.state === "err" ? "Failed" : u.pct + "%"}</span>
              </div>
              <div className={"u-bar" + (u.state === "done" ? " done" : u.state === "err" ? " err" : "")}>
                <i style={{ width: u.pct + "%" }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
