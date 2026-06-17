import Link from "next/link";
import { AuthButton, AuthUnavailable } from "@/components/AuthButton";
import { hasSupabasePublicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">H</span>
          <span>HomeCrew</span>
        </Link>
      </nav>
      <section className="grid two">
        <div className="page-title stack">
          <span className="pill">Parent sign in</span>
          <h1>Plan the week in a few taps.</h1>
          <p>Use a magic link for parent access. Kids use the family PIN instead.</p>
        </div>
        {hasSupabasePublicEnv() ? <AuthButton /> : <AuthUnavailable />}
      </section>
    </main>
  );
}
