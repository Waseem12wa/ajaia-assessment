import Link from "next/link";
import Logo from "./Logo";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="f-col f-brand">
          <span className="brand"><Logo size={28} /><span>Ajaia Docs</span></span>
          <p className="muted">A lightweight collaborative editor — write, share, and import documents with real role-based access.</p>
        </div>
        <div className="f-col">
          <h4>Product</h4>
          <Link href="/signup">Create account</Link>
          <Link href="/login">Sign in</Link>
          <a href="/#features">Features</a>
        </div>
        <div className="f-col">
          <h4>Demo accounts</h4>
          <span className="muted">alice@ajaia.dev</span>
          <span className="muted">bob@ajaia.dev</span>
          <span className="muted">carol@ajaia.dev</span>
          <span className="muted">password: <code>demo1234</code></span>
        </div>
        <div className="f-col">
          <h4>Stack</h4>
          <span className="muted">Next.js 14 · TypeScript</span>
          <span className="muted">Tiptap editor</span>
          <span className="muted">Postgres · scrypt auth</span>
        </div>
      </div>
      <div className="site-footer-bar">
        <span>Built for the Ajaia AI-Native Full-Stack assessment</span>
      </div>
    </footer>
  );
}
