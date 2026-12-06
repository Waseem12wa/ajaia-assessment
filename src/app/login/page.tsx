"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { avatarColor, initials } from "@/lib/ui";
import { toast } from "@/lib/toast";
import Logo from "@/components/Logo";

const DEMOS = [
  { email: "alice@ajaia.dev", name: "Alice" },
  { email: "bob@ajaia.dev", name: "Bob" },
  { email: "carol@ajaia.dev", name: "Carol" },
];

export default function Login() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    setErr(""); setBusy(true);
    const body = creds ?? { email, password };
    const r = await fetch("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const d = await r.json();
    setBusy(false);
    if (!r.ok) { setErr(d.error || "Sign in failed"); return; }
    toast(`Welcome back, ${d.user.name}`);
    router.push("/app");
    router.refresh();
  };

  return (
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

        <div className="demo-block">
          <span className="muted">Demo accounts — one click to sign in</span>
          <div className="demo-chips">
            {DEMOS.map((u) => (
              <button key={u.email} className="demo-chip" type="button"
                onClick={() => submit(undefined, { email: u.email, password: "demo1234" })}>
                <span className="avatar" style={{ background: avatarColor(u.name), width: 24, height: 24, fontSize: 10 }}>
                  {initials(u.name)}
                </span>
                {u.name}
              </button>
            ))}
          </div>
        </div>

        <p className="auth-alt">New here? <Link href="/signup">Create an account</Link></p>
      </div>
    </div>
  );
}
