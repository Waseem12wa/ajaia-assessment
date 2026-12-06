"use client";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useState } from "react";

const Editor = dynamic(() => import("@/components/Editor"), { ssr: false });

interface Share { userId: string; email: string; name: string; role: string }

export default function DocPage({ params }: { params: { id: string } }) {
  const [doc, setDoc] = useState<{ id: string; title: string; content: string } | null>(null);
  const [access, setAccess] = useState<string>("");
  const [shares, setShares] = useState<Share[]>([]);
  const [html, setHtml] = useState("");
  const [status, setStatus] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const r = await fetch("/api/docs/" + params.id);
    if (!r.ok) { setErr((await r.json()).error || "Cannot open document"); return; }
    const d = await r.json();
    setDoc(d.doc); setAccess(d.access); setShares(d.shares); setHtml(d.doc.content);
  }, [params.id]);

  useEffect(() => { load(); }, [load]);

  const editable = access === "owner" || access === "editor";

  const save = async () => {
    setStatus("Saving…");
    const r = await fetch("/api/docs/" + params.id, {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: html }),
    });
    setStatus(r.ok ? "Saved " + new Date().toLocaleTimeString() : "Save failed");
  };

  const rename = async () => {
    const t = prompt("New name:", doc?.title);
    if (!t) return;
    const r = await fetch("/api/docs/" + params.id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: t }) });
    if (r.ok) { setDoc(d => d && { ...d, title: t }); } else setErr((await r.json()).error);
  };

  const share = async () => {
    setErr("");
    const r = await fetch("/api/docs/" + params.id + "/share", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, role }),
    });
    const d = await r.json();
    if (!r.ok) setErr(d.error); else { setShares(d.shares); setEmail(""); }
  };

  if (err && !doc) return <div className="container"><p className="error">{err}</p><a href="/">← Back</a></div>;
  if (!doc) return <div className="container"><p className="muted">Loading…</p></div>;

  return (
    <div className="container">
      <div className="topbar">
        <div className="row">
          <a href="/">←</a>
          <h1 style={{ fontSize: 18 }}>{doc.title}</h1>
          {access === "owner" && <button onClick={rename}>Rename</button>}
          <span className="badge">{access}</span>
        </div>
        <div className="row">
          <span className="status">{status}</span>
          {editable && <button className="primary" onClick={save}>Save</button>}
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: "hidden" }}>
        <Editor content={doc.content} editable={editable} onChange={setHtml} />
      </div>

      {access === "owner" && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="section-title" style={{ marginTop: 0 }}>Share</div>
          <div className="row">
            <input placeholder="teammate@email.com" value={email} onChange={e => setEmail(e.target.value)} />
            <select value={role} onChange={e => setRole(e.target.value)}>
              <option value="editor">Can edit</option>
              <option value="viewer">Can view</option>
            </select>
            <button onClick={share}>Share</button>
          </div>
          {err && <p className="error">{err}</p>}
          <div className="muted" style={{ margin: "8px 0" }}>Demo accounts: alice@ajaia.dev · bob@ajaia.dev · carol@ajaia.dev</div>
          {shares.map(s => (
            <div key={s.userId} className="doc-item">
              <span>{s.name} ({s.email})</span><span className="badge">{s.role}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
