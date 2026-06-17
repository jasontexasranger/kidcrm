import Link from "next/link";
import { hasSupabaseAdminEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function KidLoginPage({
  searchParams
}: {
  searchParams: Promise<{ family?: string; error?: string }>;
}) {
  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">H</span>
          <span>HomeCrew</span>
        </Link>
        <Link className="button secondary" href="/parent/dashboard">
          Parent
        </Link>
      </nav>
      <KidLoginForm searchParams={searchParams} />
    </main>
  );
}

async function KidLoginForm({
  searchParams
}: {
  searchParams: Promise<{ family?: string; error?: string }>;
}) {
  const params = await searchParams;
  const family = params.family || "";
  let kids: { id: string; name: string; has_pin: boolean }[] = [];
  const ready = hasSupabaseAdminEnv();

  if (family && ready) {
    const supabase = getSupabaseAdmin();
    const { data: familyRow } = await supabase
      .from("families")
      .select("id")
      .eq("slug", family.toLowerCase().trim())
      .single();

    if (familyRow) {
      const { data } = await supabase
        .from("kids")
        .select("id, name, pin_hash")
        .eq("family_id", familyRow.id)
        .order("name");
      kids = (data || []).map((kid) => ({
        id: kid.id,
        name: kid.name,
        has_pin: Boolean(kid.pin_hash)
      }));
    }
  }

  return (
    <section className="grid two">
      <div className="page-title stack">
        <span className="pill">Kid view</span>
        <h1>Pick your name and start today.</h1>
        <p>Your grown-up can tell you the family code and PIN.</p>
      </div>
      <div className="panel stack">
        <form className="form" method="get" action="/kid">
          <div className="field">
            <label htmlFor="family-code">Family code</label>
            <input id="family-code" name="family" defaultValue={family} required />
          </div>
          <button className="secondary" type="submit">
            Find my family
          </button>
        </form>

        {!ready ? (
          <div className="empty">Supabase setup is needed before kid login works.</div>
        ) : family ? (
          kids.length ? (
            <form className="form" method="post" action="/api/kid-login">
              <input type="hidden" name="family" value={family} />
              <div className="field">
                <label htmlFor="kid_id">Name</label>
                <select id="kid_id" name="kid_id" required>
                  <option value="">Choose your name</option>
                  {kids.map((kid) => (
                    <option key={kid.id} value={kid.id}>
                      {kid.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="pin">PIN</label>
                <input id="pin" name="pin" inputMode="numeric" minLength={4} required />
              </div>
              <p className="muted">Use the family PIN the first time. After you set your own PIN, use that.</p>
              {params.error ? <p className="muted">That PIN did not match. Try again.</p> : null}
              <button type="submit">Open my chores</button>
            </form>
          ) : (
            <div className="empty">No kids were found for that family code.</div>
          )
        ) : null}
      </div>
    </section>
  );
}
