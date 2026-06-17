import Link from "next/link";
import { ParentPinLogin, ParentPinUnavailable } from "@/components/ParentPinLogin";
import { hasSupabaseAdminEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const ready = hasSupabaseAdminEnv();
  const parents = ready
    ? (await getSupabaseAdmin().from("parent_accounts").select("id, name").order("name")).data || []
    : [];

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
          <p>Choose your name and enter your parent PIN.</p>
        </div>
        {ready ? <ParentPinLogin parents={parents} error={params.error} /> : <ParentPinUnavailable />}
      </section>
    </main>
  );
}
