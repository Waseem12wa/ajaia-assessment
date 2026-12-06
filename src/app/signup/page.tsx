"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/lib/toast";
import Logo from "@/components/Logo";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";

export default function Signup() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    const r = await fetch("/api/auth/signup", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, password }),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error || "Could not create account"); return; }
    toast("Account created — welcome!");
    router.push("/app");
    router.refresh();
  };

  return (
    <div className="public-page">
      <SiteHeader />
      <div className="auth-wrap">
        <div className="card auth-card">
        <Link href="/" className="brand"><Logo size={30} />Ajaia Docs</Link>
        <h1>Create your account</h1>
        <p className="muted sub">Start writing and sharing in seconds.</p>
        <form onSubmit={submit}>
          <label className="field">
            Full name
            <input className="input" required placeholder="Ada Lovelace"
              value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            Email
            <input className="input" type="email" required autoComplete="email"
              placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="field">
            Password <span className="muted" style={{ fontWeight: 400 }}>(min. 8 characters)</span>
            <input className="input" type="password" required minLength={8} autoComplete="new-password"
              placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {err && <p className="error-text" style={{ marginBottom: 12 }}>{err}</p>}
          <button className="btn primary" type="submit" disabled={busy}>{busy ? "Creating…" : "Create account"}</button>
        </form>
        <p className="auth-alt">Already have an account? <Link href="/login">Sign in</Link></p>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
}
