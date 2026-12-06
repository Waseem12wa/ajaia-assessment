import Link from "next/link";
import Logo from "./Logo";

export default function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="brand"><Logo size={30} /><span>Ajaia Docs</span></Link>
        <nav className="site-nav">
          <a href="/#features">Features</a>
          <a href="/login">Demo accounts</a>
        </nav>
        <div style={{ display: "flex", gap: 8 }}>
          <Link className="btn ghost" href="/login">Sign in</Link>
          <Link className="btn primary" href="/signup">Get started</Link>
        </div>
      </div>
    </header>
  );
}
