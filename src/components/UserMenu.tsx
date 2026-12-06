"use client";
import { useRouter } from "next/navigation";
import { avatarColor, initials } from "@/lib/ui";
import { toast } from "@/lib/toast";

export default function UserMenu({ user, compact }: { user: { name: string; email: string }; compact?: boolean }) {
  const router = useRouter();
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    toast("Signed out");
    router.push("/login");
    router.refresh();
  };
  if (compact)
    return (
      <div className="side-user" style={{ justifyContent: "center", padding: 4 }}>
        <button className="avatar lg" style={{ background: avatarColor(user.name), border: 0, cursor: "pointer" }}
          title={`${user.name} — sign out`} onClick={logout}>
          {initials(user.name)}
        </button>
      </div>
    );
  return (
    <div className="side-user">
      <span className="avatar lg" style={{ background: avatarColor(user.name) }}>{initials(user.name)}</span>
      <div className="meta">
        <div className="name">{user.name}</div>
        <div className="email">{user.email}</div>
      </div>
      <button className="btn icon ghost" title="Sign out" onClick={logout}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" />
        </svg>
      </button>
    </div>
  );
}
