import Link from "next/link";

export default function SetupRequiredPage() {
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
          <span className="pill">Setup needed</span>
          <h1>Connect Supabase first.</h1>
          <p>
            The app is running, but the database settings are not in `.env.local` yet.
            Add the Supabase values, run the SQL schema, then restart the app.
          </p>
        </div>
        <div className="panel stack">
          <h2>Required values</h2>
          <div className="item">
            <code>NEXT_PUBLIC_SUPABASE_URL</code>
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
            <code>SUPABASE_SERVICE_ROLE_KEY</code>
            <code>KID_SESSION_SECRET</code>
          </div>
          <p className="muted">The exact steps are in the README.</p>
          <Link className="button" href="/">
            Back home
          </Link>
        </div>
      </section>
    </main>
  );
}
