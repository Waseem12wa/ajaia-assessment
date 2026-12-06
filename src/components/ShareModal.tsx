"use client";
import { useState } from "react";
import { avatarColor, initials } from "@/lib/ui";
import { toast } from "@/lib/toast";

interface Share { userId: string; email: string; name: string; role: string }

export default function ShareModal({
  docId, shares, onChange, onClose,
}: {
  docId: string;
  shares: Share[];
  onChange: (shares: Share[]) => void;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const share = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim()) return;
    setErr(""); setBusy(true);
    const r = await fetch(`/api/docs/${docId}/share`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), role }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error || "Could not share"); return; }
    onChange(d.shares);
    setEmail("");
    toast("Document shared");
  };

  const setMemberRole = async (userId: string, newRole: string) => {
    const member = shares.find((s) => s.userId === userId);
    if (!member) return;
    const r = await fetch(`/api/docs/${docId}/share`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: member.email, role: newRole }),
    });
    const d = await r.json();
    if (r.ok) onChange(d.shares); else toast(d.error || "Failed", "error");
  };

  const remove = async (userId: string) => {
    const r = await fetch(`/api/docs/${docId}/share`, {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const d = await r.json();
    if (r.ok) { onChange(d.shares); toast("Access removed"); }
    else toast(d.error || "Failed", "error");
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Share document</h2>
        <p className="muted sub">Invite people by email — they sign in to collaborate.</p>
        <form className="share-input-row" onSubmit={share}>
          <input className="input" type="email" placeholder="teammate@email.com" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="editor">Can edit</option>
            <option value="viewer">Can view</option>
          </select>
          <button className="btn primary" type="submit" disabled={busy}>Share</button>
        </form>
        {err && <p className="error-text">{err}</p>}
        <p className="muted" style={{ marginTop: 10 }}>Demo accounts: alice@ · bob@ · carol@ajaia.dev</p>

        {shares.length > 0 && (
          <div className="member-list">
            {shares.map((s) => (
              <div className="member" key={s.userId}>
                <span className="avatar" style={{ background: avatarColor(s.name) }}>{initials(s.name)}</span>
                <div className="meta">
                  <div className="name">{s.name}</div>
                  <div className="email">{s.email}</div>
                </div>
                <select value={s.role} onChange={(e) => setMemberRole(s.userId, e.target.value)}>
                  <option value="editor">Can edit</option>
                  <option value="viewer">Can view</option>
                </select>
                <button className="remove" title="Remove access" onClick={() => remove(s.userId)}>
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
