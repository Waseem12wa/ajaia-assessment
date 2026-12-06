"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/lib/toast";
import Logo from "@/components/Logo";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(""); setBusy(true);
    const r = await fetch("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error || "Sign in failed"); return; }
    toast(`Welcome back, ${d.user.name}`);
    router.push("/app");
    router.refresh();
  };

  return (
    <div className="public-page">
      <SiteHeader />
      <div className="auth-wrap">
        <div className="card auth-card">
        <Link href="/" className="brand"><Logo size={30} />Ajaia Docs</Link>
        <h1>Sign in</h1>
        <p className="muted sub">Welcome back — your documents are waiting.</p>
        <form onSubmit={submit}>
          <label className="field">
            Email
            <input className="input" type="email" required autoComplete="email"
              placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            Password
            <input className="input" type="password" required autoComplete="current-password"
              placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {err && <p className="error-text" style={{ marginBottom: 12 }}>{err}</p>}
          <button className="btn primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        </form>
        <p className="auth-alt">New here? <Link href="/signup">Create an account</Link></p>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
