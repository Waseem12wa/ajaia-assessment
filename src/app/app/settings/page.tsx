"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { avatarColor, initials } from "@/lib/ui";
import { toast } from "@/lib/toast";
import Logo from "@/components/Logo";

export default function Settings() {
  const router = useRouter();
  const [me, setMe] = useState<{ id: string; name: string; email: string } | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetch("/api/me").then((r) => r.json()).then((d) => {
      if (!d.user) { location.href = "/login"; return; }
      setMe(d.user); setName(d.user.name);
    });
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || name.trim() === me?.name) return;
    setBusy(true);
    const r = await fetch("/api/me", {
      method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    setBusy(false);
    if (!r.ok) toast((await r.json()).error, "error");
    else { setMe((m) => m && { ...m, name: name.trim() }); toast("Profile updated"); }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  };

  if (!me) return <div className="page-state"><div className="spinner" /></div>;

  return (
    <div className="public-page">
      <header className="site-header">
        <div className="site-header-inner">
          <a className="brand" href="/app"><Logo size={30} /><span>Ajaia Docs</span></a>
          <div style={{ marginLeft: "auto" }}>
            <a className="btn ghost" href="/app">← Back to workspace</a>
          </div>
        </div>
      </header>

      <div className="auth-wrap" style={{ justifyContent: "flex-start", paddingTop: 48 }}>
        <div style={{ width: "100%", maxWidth: 520 }}>
          <h1 style={{ fontSize: 24, marginBottom: 6 }}>Settings</h1>
          <p className="muted" style={{ marginBottom: 24 }}>Manage your account.</p>

          <div className="card" style={{ padding: 26 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 22 }}>
              <span className="avatar lg" style={{ width: 52, height: 52, fontSize: 18, background: avatarColor(me.name) }}>
                {initials(me.name)}
              </span>
              <div>
                <div style={{ fontWeight: 650, fontSize: 16 }}>{me.name}</div>
                <div className="muted">{me.email}</div>
              </div>
            </div>
            <form onSubmit={save}>
              <label className="field">
                Display name
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
              </label>
              <label className="field">
                Email
                <input className="input" value={me.email} disabled style={{ opacity: 0.6 }} />
              </label>
              <button className="btn primary" type="submit" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
            </form>
          </div>

          <div className="card" style={{ padding: 20, marginTop: 18, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div>
              <div style={{ fontWeight: 600 }}>Sign out</div>
              <div className="muted">End your session on this device.</div>
            </div>
            <button className="btn" onClick={logout}>Sign out</button>
          </div>
        </div>
      </div>
    </div>
  );
}
