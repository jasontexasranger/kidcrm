import Link from "next/link";
import { createFamily } from "@/lib/parent-actions";
import { hasSupabasePublicEnv } from "@/lib/env";
import { getSupabaseServer } from "@/lib/supabase-server";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function ParentSetupPage() {
  if (!hasSupabasePublicEnv()) redirect("/setup-required");

  const supabase = await getSupabaseServer();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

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
          <span className="pill">First setup</span>
          <h1>Create your family space.</h1>
          <p>The family code is what kids enter before choosing their name.</p>
        </div>
        <form action={createFamily} className="panel form">
          <div className="field">
            <label htmlFor="name">Family name</label>
            <input id="name" name="name" placeholder="The Rivera Family" required />
          </div>
          <div className="field">
            <label htmlFor="slug">Family code</label>
            <input id="slug" name="slug" pattern="[a-z0-9-]+" placeholder="rivera" required />
          </div>
          <div className="field">
            <label htmlFor="pin">Shared kid PIN</label>
            <input id="pin" name="pin" inputMode="numeric" minLength={4} required />
          </div>
          <button type="submit">Create family</button>
        </form>
      </section>
    </main>
  );
}
