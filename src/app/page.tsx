"use client";
import { useCallback, useEffect, useRef, useState } from "react";

interface User { id: string; email: string; name: string }
interface DocItem { id: string; title: string; updatedAt: string; shareRole?: string }

export default function Home() {
  const [me, setMe] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [owned, setOwned] = useState<DocItem[]>([]);
  const [shared, setShared] = useState<DocItem[]>([]);
  const [err, setErr] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const [meR, usR, dR] = await Promise.all([
      fetch("/api/me"), fetch("/api/users"), fetch("/api/docs"),
    ]);
    setMe((await meR.json()).user);
    setUsers((await usR.json()).users);
    if (dR.ok) {
      const d = await dR.json();
      setOwned(d.owned); setShared(d.shared);
    } else { setOwned([]); setShared([]); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const login = async (email: string) => {
    await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
    setErr(""); load();
  };
  const logout = async () => { await fetch("/api/login", { method: "DELETE" }); load(); };

  const create = async () => {
    const r = await fetch("/api/docs", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Untitled document" }) });
    if (r.ok) location.href = "/doc/" + (await r.json()).doc.id;
  };

  const upload = async (f: File) => {
    const fd = new FormData(); fd.append("file", f);
    const r = await fetch("/api/upload", { method: "POST", body: fd });
    const d = await r.json();
    if (!r.ok) setErr(d.error || "Upload failed"); else location.href = "/doc/" + d.doc.id;
  };

  const rename = async (id: string) => {
    const t = prompt("New name:");
    if (!t) return;
    const r = await fetch("/api/docs/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }) });
    if (!r.ok) setErr((await r.json()).error); else load();
  };

  const Row = ({ d, mine }: { d: DocItem; mine: boolean }) => (
    <div className="doc-item">
      <div>
        <a className="doc-title" href={"/doc/" + d.id}>{d.title}</a>
        {d.shareRole && <span className="badge">{d.shareRole}</span>}
        <div className="muted">Updated {new Date(d.updatedAt).toLocaleString()}</div>
      </div>
      {mine && <button onClick={() => rename(d.id)}>Rename</button>}
    </div>
  );

  return (
    <div className="container">
      <div className="topbar"><h1>Ajaia Docs</h1>
        {me && <div className="row"><span className="muted">{me.name} ({me.email})</span><button onClick={logout}>Sign out</button></div>}
      </div>

      <div className="card">
        <div className="muted" style={{ marginBottom: 8 }}>Demo accounts — sign in as:</div>
        <div className="row">
          {users.map(u => (
            <button key={u.id} className={"user-pill" + (me?.id === u.id ? " active" : "")} onClick={() => login(u.email)}>
              {u.name}
            </button>
          ))}
        </div>
      </div>

      {err && <p className="error">{err}</p>}

      {me && <>
        <div className="row" style={{ margin: "18px 0" }}>
          <button className="primary" onClick={create}>+ New document</button>
          <button onClick={() => fileRef.current?.click()}>Import .txt / .md</button>
          <input ref={fileRef} type="file" accept=".txt,.md,.markdown" hidden
            onChange={e => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>

        <div className="section-title">Your documents</div>
        <div className="card">{owned.length ? owned.map(d => <Row key={d.id} d={d} mine />) : <p className="muted">No documents yet.</p>}</div>

        <div className="section-title">Shared with you</div>
        <div className="card">{shared.length ? shared.map(d => <Row key={d.id} d={d} mine={false} />) : <p className="muted">Nothing shared yet.</p>}</div>
      </>}
      {!me && <p className="muted" style={{ marginTop: 16 }}>Pick a demo account above to see documents and sharing.</p>}
    </div>
  );
}
