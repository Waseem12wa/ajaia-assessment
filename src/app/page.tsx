import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";

const FEATURES = [
  {
    title: "Rich-text editing",
    body: "Headings, lists, quotes and code blocks with a clean, focused toolbar — powered by Tiptap.",
    icon: <path d="M4 7V5h16v2h-6v10h-3V7H4Zm-1 12h18v2H3v-2Z" />,
  },
  {
    title: "Real sharing",
    body: "Share by email with edit or view roles. Permissions are enforced server-side on every request.",
    icon: <path d="M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-7 16a7 7 0 0 1 14 0v2H5v-2Zm14-8 4 3-4 3v-2h-4v-2h4v-2Z" />,
  },
  {
    title: "File import",
    body: "Drop in a .txt or .md file and it becomes an editable document — markdown structure preserved.",
    icon: <path d="M12 3v10m0 0 4-4m-4 4-4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" stroke="currentColor" />,
  },
  {
    title: "Persistent by default",
    body: "Postgres in production, durable JSON locally. Documents, shares and sessions survive restarts.",
    icon: <path d="M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3Zm8 6v6c0 1.7-3.6 3-8 3s-8-1.3-8-3V9m16 3c0 1.7-3.6 3-8 3s-8-1.3-8-3" fill="none" strokeWidth="2" strokeLinecap="round" stroke="currentColor" />,
  },
];

export default async function Landing() {
  if (await currentUser()) redirect("/app");

  return (
    <div>
      <nav className="landing-nav">
        <span className="brand"><span className="brand-mark">A</span>Ajaia Docs</span>
        <div className="row" style={{ display: "flex", gap: 8 }}>
          <Link className="btn ghost" href="/login">Sign in</Link>
          <Link className="btn primary" href="/signup">Get started</Link>
        </div>
      </nav>

      <section className="hero">
        <h1>Write, share, and ship<br /><span className="grad">documents together.</span></h1>
        <p>
          Ajaia Docs is a lightweight collaborative editor — rich formatting, role-based
          sharing, file import, and durable storage. Focused on the workflows that matter.
        </p>
        <div className="hero-cta">
          <Link className="btn primary" href="/signup" style={{ padding: "11px 22px", fontSize: 15 }}>Create free account</Link>
          <Link className="btn" href="/login" style={{ padding: "11px 22px", fontSize: 15 }}>Try the demo accounts</Link>
        </div>

        <div className="hero-mock" aria-hidden>
          <div className="hero-mock-bar">
            <i style={{ background: "#f87171" }} /><i style={{ background: "#fbbf24" }} /><i style={{ background: "#34d399" }} />
          </div>
          <div className="hero-mock-tools"><i /><i /><i /><i /><i /><i /><i /><i /></div>
          <div className="hero-mock-body">
            <i className="w40" /><i className="w90" /><i className="w75" /><i className="w85" /><i className="w60" /><i className="w50" />
          </div>
        </div>
      </section>

      <section className="features">
        {FEATURES.map((f) => (
          <div className="card feature" key={f.title}>
            <div className="f-icon">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor">{f.icon}</svg>
            </div>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        ))}
      </section>

      <footer className="landing-footer muted">
        Demo accounts: alice@ajaia.dev · bob@ajaia.dev · carol@ajaia.dev — password <code>demo1234</code>
      </footer>
    </div>
  );
}
