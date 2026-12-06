"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { avatarColor, initials, timeAgo } from "@/lib/ui";
import { toast } from "@/lib/toast";

const UserMenu = dynamic(() => import("@/components/UserMenu"), { ssr: false });
import Logo from "@/components/Logo";

interface User { id: string; email: string; name: string }
interface DocItem {
  id: string; title: string; content: string; updatedAt: string; deletedAt?: string | null;
  sourceName?: string | null; starred?: boolean; shareRole?: string;
  ownerName?: string; ownerEmail?: string; openedAt?: string;
}
interface UploadItem { id: number; name: string; pct: number; state: "up" | "done" | "err" }
type Tab = "home" | "mine" | "shared" | "starred" | "recent" | "trash";

const I = (d: React.ReactNode, s = 15) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const ICON = {
  home: I(<><path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" /><path d="M9 22V12h6v10" /></>, 16),
  doc: I(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h5" /></>),
  docs: I(<><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /><path d="M8 13h8M8 17h5" /></>, 16),
  plus: I(<path d="M12 5v14M5 12h14" />, 16),
  upload: I(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5" /><path d="M12 3v12" /></>),
  share: I(<><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 10.5 6.8-4M8.6 13.5l6.8 4" /></>, 16),
  star: (filled: boolean, s = 14) => (
    <svg width={s} height={s} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z" />
    </svg>
  ),
  starNav: I(<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2Z" />, 16),
  clock: I(<><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>, 16),
  trash: I(<><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></>, 16),
  gear: I(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h0a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55h0a1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v0a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1Z" /></>, 16),
  search: I(<><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></>),
  grid: I(<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>, 14),
  list: I(<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></>, 14),
  dots: I(<><circle cx="12" cy="5" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="19" r="1.6" fill="currentColor" stroke="none" /></>, 15),
  pen: I(<path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />, 13),
  open: I(<><path d="M15 3h6v6" /><path d="M10 14 21 3" /><path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" /></>, 13),
  sort: I(<><path d="m3 8 4-4 4 4" /><path d="M7 4v16" /><path d="m21 16-4 4-4-4" /><path d="M17 20V4" /></>, 14),
  cloudUp: I(<><path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2" /><path d="m12 12-3.5 3.5M12 12l3.5 3.5M12 12v9" /></>, 26),
  copy: I(<><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></>, 13),
  restore: I(<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /></>, 13),
  chevL: I(<path d="m15 18-6-6 6-6" />, 14),
  menu: I(<path d="M4 6h16M4 12h16M4 18h16" />, 17),
};

function excerpt(html: string, max = 200): string {
  const t = html.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max) + "…" : t;
}

let uploadSeq = 1;

export default function Dashboard() {
  const [me, setMe] = useState<User | null | undefined>(undefined);
  const [owned, setOwned] = useState<DocItem[]>([]);
  const [shared, setShared] = useState<DocItem[]>([]);
  const [trash, setTrash] = useState<DocItem[]>([]);
  const [recent, setRecent] = useState<DocItem[]>([]);
  const [tab, setTab] = useState<Tab>("home");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [sort, setSort] = useState<"recent" | "az" | "za">("recent");
  const [sortOpen, setSortOpen] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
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
      setTrash(d.trash ?? []); setRecent(d.recent ?? []);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    setCollapsed(localStorage.getItem("sidebar-collapsed") === "1");
    const close = () => { setMenuFor(null); setSortOpen(false); };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const toggleCollapse = () => {
    setCollapsed((c) => { localStorage.setItem("sidebar-collapsed", c ? "0" : "1"); return !c; });
  };

  const create = async () => {
    const r = await fetch("/api/docs", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Untitled document" }),
    });
    if (r.ok) location.href = "/app/doc/" + (await r.json()).doc.id;
    else toast("Could not create document", "error");
  };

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
        let ok = xhr.status < 300; let title = f.name;
        try {
          const j = JSON.parse(xhr.responseText);
          title = j.doc?.title ?? title; ok = ok && !!j.doc;
          if (!ok && j.error) toast(j.error, "error");
        } catch { ok = false; if (xhr.status < 300) ok = false; }
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, pct: 100, state: ok ? "done" : "err" } : x)));
        if (ok) { toast(`Imported "${title}"`); load(); }
        else if (xhr.status >= 300) { try { toast(JSON.parse(xhr.responseText).error || "Upload failed", "error"); } catch { toast("Upload failed", "error"); } }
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

  const trashDoc = async (id: string, permanent = false) => {
    const r = await fetch("/api/docs/" + id, { method: "DELETE" });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast(permanent ? "Deleted permanently" : "Moved to trash"); load(); }
  };
  const restore = async (id: string) => {
    const r = await fetch("/api/docs/" + id, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trash: false }),
    });
    if (!r.ok) toast((await r.json()).error, "error");
    else { toast("Restored"); load(); }
  };
  const toggleStar = async (id: string, starred: boolean) => {
    // optimistic
    const patch = (list: DocItem[]) => list.map((d) => (d.id === id ? { ...d, starred } : d));
    setOwned(patch); setShared(patch); setRecent(patch);
    const r = await fetch(`/api/docs/${id}/star`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ starred }),
    });
    if (!r.ok) { toast((await r.json()).error, "error"); load(); }
  };
  const duplicate = async (id: string) => {
    const r = await fetch(`/api/docs/${id}/duplicate`, { method: "POST" });
    const d = await r.json();
    if (!r.ok) toast(d.error, "error");
    else { toast("Duplicated to your documents"); load(); }
  };

  if (me === undefined)
    return <div className="page-state"><div className="spinner" /></div>;
  if (!me) return null;

  const allLive = [...owned, ...shared];
  const starredDocs = allLive.filter((d) => d.starred);
  const tabDocs: DocItem[] =
    tab === "mine" ? owned : tab === "shared" ? shared :
    tab === "starred" ? starredDocs : tab === "recent" ? recent :
    tab === "trash" ? trash : [];
  const filtered = tabDocs
    .filter((d) => d.title.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) =>
      sort === "az" ? a.title.localeCompare(b.title)
      : sort === "za" ? b.title.localeCompare(a.title)
      : tab === "trash" ? (b.deletedAt ?? "").localeCompare(a.deletedAt ?? "")
      : tab === "recent" ? (b.openedAt ?? "").localeCompare(a.openedAt ?? "")
      : b.updatedAt.localeCompare(a.updatedAt));

  const TAB_TITLE: Record<Tab, string> = {
    home: "Home", mine: "My documents", shared: "Shared with me",
    starred: "Starred", recent: "Recent", trash: "Trash",
  };

  const NavBtn = ({ t, icon, count }: { t: Tab; icon: React.ReactNode; count?: number }) => (
    <button className={"side-item" + (tab === t ? " active" : "")} title={collapsed ? TAB_TITLE[t] : undefined}
      onClick={() => { setTab(t); setDrawer(false); setQuery(""); }}>
      {icon}<span className="nav-label">{TAB_TITLE[t]}</span>
      {count !== undefined && !collapsed && <span className="count">{count}</span>}
    </button>
  );

  const NavContent = () => (
    <>
      <button className="side-btn primary" onClick={create} title="New document">
        {ICON.plus}<span className="nav-label">New document</span>
      </button>
      <button className="side-btn subtle" onClick={() => fileRef.current?.click()} title="Import file">
        {ICON.upload}<span className="nav-label">Import file</span>
      </button>
      <div className="side-label nav-label">Workspace</div>
      <nav className="side-nav">
        <NavBtn t="home" icon={ICON.home} />
        <NavBtn t="mine" icon={ICON.docs} count={owned.length} />
        <NavBtn t="shared" icon={ICON.share} count={shared.length} />
        <NavBtn t="starred" icon={ICON.starNav} count={starredDocs.length} />
        <NavBtn t="recent" icon={ICON.clock} count={recent.length} />
      </nav>
      <div className="side-label nav-label">Manage</div>
      <nav className="side-nav">
        <NavBtn t="trash" icon={ICON.trash} count={trash.length} />
        <a className="side-item" href="/app/settings" title={collapsed ? "Settings" : undefined}>
          {ICON.gear}<span className="nav-label">Settings</span>
        </a>
      </nav>
    </>
  );

  const StarBtn = ({ d }: { d: DocItem }) => (
    <button
      className={"card-star" + (d.starred ? " starred" : "")}
      title={d.starred ? "Remove star" : "Star"}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleStar(d.id, !d.starred); }}>
      {ICON.star(!!d.starred)}
    </button>
  );

  const CardMenu = ({ d, mine }: { d: DocItem; mine: boolean }) => (
    <div className="menu-wrap" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
      <button className={"card-menu-btn" + (menuFor === d.id ? " open" : "")}
        onClick={() => setMenuFor(menuFor === d.id ? null : d.id)} title="Actions">
        {ICON.dots}
      </button>
      {menuFor === d.id && (
        <div className="menu">
          <a className="menu-item" href={"/app/doc/" + d.id}>{ICON.open} Open</a>
          {mine && (
            <button className="menu-item" onClick={() => { setMenuFor(null); setRenaming(d.id); setTimeout(() => renameRef.current?.focus(), 30); }}>
              {ICON.pen} Rename
            </button>
          )}
          <button className="menu-item" onClick={() => { setMenuFor(null); duplicate(d.id); }}>{ICON.copy} Duplicate</button>
          {mine && (
            <button className="menu-item danger" onClick={() => { setMenuFor(null); trashDoc(d.id); }}>
              {ICON.trash} Move to trash
            </button>
          )}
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
          <StarBtn d={d} />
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
              <span className="muted">{mine ? "Edited" : d.ownerName} · {timeAgo(tab === "recent" && d.openedAt ? d.openedAt : d.updatedAt)}</span>
            </div>
            {mine ? <CardMenu d={d} mine /> : (
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span className={`badge ${d.shareRole === "viewer" ? "viewer" : ""}`}>{d.shareRole === "viewer" ? "View" : "Edit"}</span>
                <CardMenu d={d} mine={false} />
              </div>
            )}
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
      <StarBtn d={d} />
      <span className="r-owner">
        <span className="avatar" style={{ background: avatarColor(d.ownerName || me.name) }}>{initials(d.ownerName || me.name)}</span>
        <span className="muted">{mine ? "You" : d.ownerName}</span>
      </span>
      <span className="r-time">{timeAgo(tab === "recent" && d.openedAt ? d.openedAt : d.updatedAt)}</span>
      {mine ? <CardMenu d={d} mine /> : <span className={`badge ${d.shareRole === "viewer" ? "viewer" : ""}`}>{d.shareRole === "viewer" ? "View" : "Edit"}</span>}
    </a>
  );

  const TrashRow = ({ d }: { d: DocItem }) => (
    <div className="doc-row" style={{ cursor: "default" }}>
      <span className="doc-icon" style={{ background: "var(--danger-soft)", color: "var(--danger)" }}>{ICON.trash}</span>
      <span className="r-title">{d.title}</span>
      <span className="r-time" style={{ width: "auto" }}>Deleted {timeAgo(d.deletedAt ?? d.updatedAt)}</span>
      <div style={{ display: "flex", gap: 6 }}>
        <button className="btn sm" onClick={() => restore(d.id)}>{ICON.restore} Restore</button>
        <button className={"btn sm danger" + (confirmDel === d.id ? " confirm" : "")}
          onClick={() => confirmDel === d.id ? trashDoc(d.id, true) : (setConfirmDel(d.id), setTimeout(() => setConfirmDel((c) => c === d.id ? null : c), 3000))}>
          {confirmDel === d.id ? "Confirm" : "Delete forever"}
        </button>
      </div>
    </div>
  );

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="shell">
      <aside className={"sidebar" + (collapsed ? " collapsed" : "")}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <a className="brand" href="/app"><Logo size={30} /><span className="nav-label">Ajaia Docs</span></a>
          <button className="collapse-btn" onClick={toggleCollapse} title={collapsed ? "Expand" : "Collapse"}>
            {ICON.chevL}
          </button>
        </div>
        <NavContent />
        <div className="side-foot"><UserMenu user={me} compact={collapsed} /></div>
      </aside>

      {drawer && <div className="drawer-backdrop" onClick={() => setDrawer(false)} />}
      <aside className={"sidebar drawer" + (drawer ? " open" : "")}>
        <a className="brand" href="/app"><Logo size={30} /><span className="nav-label">Ajaia Docs</span></a>
        <NavContent />
        <div className="side-foot"><UserMenu user={me} /></div>
      </aside>

      <div className="mobile-top">
        <button className="btn ghost icon" style={{ color: "#fff" }} onClick={() => setDrawer(true)}>{ICON.menu}</button>
        <a className="brand" href="/app" style={{ color: "#fff" }}><Logo size={26} />Ajaia Docs</a>
        <UserMenu user={me} />
      </div>

      <main className="main" onDragEnter={onDragEnter} onDragLeave={onDragLeave} onDragOver={(e) => e.preventDefault()} onDrop={onDrop}>
        <div className="main-inner">
          {tab === "home" ? (
            <>
              <div className="home-hero">
                <div>
                  <h1>{greeting}, {me.name.split(" ")[0]}</h1>
                  <p className="muted" style={{ margin: "6px 0 0" }}>
                    {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
                  </p>
                </div>
                <div className="home-actions">
                  <button className="btn primary" onClick={create}>{ICON.plus} New document</button>
                  <button className="btn" onClick={() => fileRef.current?.click()}>{ICON.upload} Import</button>
                </div>
              </div>

              <div className="stat-row">
                <div className="stat"><div className="s-num">{owned.length}</div><div className="s-label">My documents</div></div>
                <div className="stat"><div className="s-num">{shared.length}</div><div className="s-label">Shared with me</div></div>
                <div className="stat"><div className="s-num">{starredDocs.length}</div><div className="s-label">Starred</div></div>
                <div className="stat"><div className="s-num">{recent.length}</div><div className="s-label">Recently opened</div></div>
              </div>

              {recent.length > 0 && (
                <>
                  <div className="section-head">Jump back in</div>
                  <div className="recent-strip">
                    {recent.slice(0, 8).map((d) => (
                      <a className="recent-chip card" key={d.id} href={"/app/doc/" + d.id}>
                        <span className="doc-icon" style={{ width: 30, height: 34 }}>{ICON.doc}</span>
                        <span className="rc-meta">
                          <span className="rc-title">{d.title}</span>
                          <span className="muted" style={{ fontSize: 11.5 }}>{timeAgo(d.openedAt ?? d.updatedAt)}</span>
                        </span>
                      </a>
                    ))}
                  </div>
                </>
              )}

              <div className="section-head">{starredDocs.length ? "Starred" : "Recent documents"}</div>
              <div className="doc-grid">
                {(starredDocs.length ? starredDocs : allLive.slice(0, 8)).slice(0, 8).map((d) => (
                  <DocCard key={d.id} d={d} mine={owned.some((o) => o.id === d.id)} />
                ))}
              </div>
              {allLive.length === 0 && (
                <div className="doc-grid" style={{ marginTop: 4 }}>
                  <button className="action-tile" onClick={create}>
                    <span className="a-icon">{ICON.plus}</span>
                    <span className="a-title">New document</span>
                    <span className="a-sub">Start with a blank page</span>
                  </button>
                  <button className="action-tile" onClick={() => fileRef.current?.click()}>
                    <span className="a-icon">{ICON.upload}</span>
                    <span className="a-title">Import file</span>
                    <span className="a-sub">.txt, .md or .docx — or drop anywhere</span>
                  </button>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="dash-head">
                <div>
                  <h1>{TAB_TITLE[tab]}</h1>
                  <div className="sub">{filtered.length} document{filtered.length === 1 ? "" : "s"}</div>
                </div>
                {tab !== "trash" && (
                  <div className="dash-tools">
                    <div className="search-wrap">
                      {ICON.search}
                      <input className="input" placeholder="Search documents…" value={query} onChange={(e) => setQuery(e.target.value)} />
                    </div>
                    <div className="menu-wrap" onClick={(e) => e.stopPropagation()}>
                      <button className="btn" onClick={() => setSortOpen(!sortOpen)}>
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
                )}
              </div>

              <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.docx" multiple hidden
                onChange={(e) => { if (e.target.files?.length) uploadFiles(e.target.files); e.target.value = ""; }} />

              {tab === "trash" ? (
                filtered.length === 0 ? (
                  <div className="card empty">
                    <span className="e-icon">{ICON.trash}</span>
                    <h3>Trash is empty</h3>
                    <p className="muted">Deleted documents wait here — restore them or delete forever.</p>
                  </div>
                ) : (
                  <div className="doc-list">{filtered.map((d) => <TrashRow key={d.id} d={d} />)}</div>
                )
              ) : filtered.length === 0 ? (
                <div className={view === "grid" && tab === "mine" && !query ? "doc-grid" : ""}>
                  {tab === "mine" && !query && view === "grid" && (
                    <>
                      <button className="action-tile" onClick={create}>
                        <span className="a-icon">{ICON.plus}</span>
                        <span className="a-title">New document</span>
                        <span className="a-sub">Start with a blank page</span>
                      </button>
                      <button className="action-tile" onClick={() => fileRef.current?.click()}>
                        <span className="a-icon">{ICON.upload}</span>
                        <span className="a-title">Import file</span>
                        <span className="a-sub">.txt, .md or .docx — or drop anywhere</span>
                      </button>
                    </>
                  )}
                  <div className="card empty">
                    <span className="e-icon">{tab === "shared" ? ICON.share : tab === "starred" ? ICON.starNav : tab === "recent" ? ICON.clock : ICON.search}</span>
                    <h3>{query ? "No matches" : tab === "mine" ? "No documents yet" : tab === "shared" ? "Nothing shared with you" : tab === "starred" ? "No starred documents" : "No recent activity"}</h3>
                    <p className="muted">{query ? `No documents match "${query}".` : tab === "mine" ? "Create a document or drop a file to import it." : tab === "shared" ? "Documents teammates share with your email appear here." : tab === "starred" ? "Star documents to pin them here." : "Documents you open will appear here."}</p>
                  </div>
                </div>
              ) : view === "grid" ? (
                <div className="doc-grid">
                  {filtered.map((d) => <DocCard key={d.id} d={d} mine={owned.some((o) => o.id === d.id)} />)}
                </div>
              ) : (
                <div className="doc-list">
                  {filtered.map((d) => <DocRow key={d.id} d={d} mine={owned.some((o) => o.id === d.id)} />)}
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {dragging && (
        <div className="drop-overlay">
          <div className="drop-box">
            <div className="d-icon">{ICON.cloudUp}</div>
            <h3>Drop to import</h3>
            <p className="muted">.txt, .md or .docx files become editable documents</p>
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
