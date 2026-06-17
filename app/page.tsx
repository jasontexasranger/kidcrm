import Link from "next/link";

export default function HomePage() {
  return (
    <main className="app-shell">
      <nav className="topbar">
        <div className="brand">
          <span className="brand-mark">H</span>
          <span>HomeCrew</span>
        </div>
        <div className="nav-links">
          <Link className="secondary" href="/kid">
            Kid view
          </Link>
          <Link href="/parent/dashboard">Parent view</Link>
        </div>
      </nav>
      <section className="hero">
        <div className="stack">
          <span className="pill">Chores + schedule</span>
          <h1>One calm place for the family day.</h1>
          <p>
            Parents plan chores, recurring routines, and events. Kids open a
            simple phone-friendly view, see what matters today, and mark work
            ready for approval.
          </p>
        </div>
        <div className="grid three">
          <div className="panel">
            <h2>Parent control</h2>
            <p className="muted">Create kids, chores, repeats, events, and approvals.</p>
          </div>
          <div className="panel">
            <h2>Kid login</h2>
            <p className="muted">Kids choose their name and enter the shared family PIN.</p>
          </div>
          <div className="panel">
            <h2>Today first</h2>
            <p className="muted">Daily chores and weekly plans stay easy to scan.</p>
          </div>
        </div>
      </section>
    </main>
  );
}
