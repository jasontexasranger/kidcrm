import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { addDaysISO, todayISO, weekdayName } from "@/lib/dates";
import { getKidCookieName, verifyKidSession } from "@/lib/kid-session";
import { getSupabaseAdmin } from "@/lib/supabase";
import { markChoreComplete, markPoopPickedUp, setKidPin } from "@/app/kid/actions";

type ChoreOccurrence = {
  chore_id: string;
  title: string;
  points: number;
  occurrence_date: string;
  status: string | null;
};

export default async function KidTodayPage() {
  const cookieStore = await cookies();
  const session = verifyKidSession(cookieStore.get(getKidCookieName())?.value);
  if (!session) redirect("/kid");

  const supabase = getSupabaseAdmin();
  const start = todayISO();
  const end = addDaysISO(7);

  const [
    { data: chores },
    { data: events },
    { data: leaderboard },
    { data: dogPoopRotation },
    { data: dogPoopState },
    { data: kidProfile }
  ] = await Promise.all([
    supabase.rpc("kid_chores_between", {
      selected_kid_id: session.kidId,
      start_date: start,
      end_date: start
    }),
    supabase
      .from("schedule_events")
      .select("*")
      .eq("family_id", session.familyId)
      .gte("event_date", start)
      .lte("event_date", end)
      .order("event_date"),
    supabase
      .from("kids")
      .select("id, name, points_balance")
      .eq("family_id", session.familyId)
      .order("points_balance", { ascending: false })
      .order("name"),
    supabase
      .from("dog_poop_rotation")
      .select("kid_id, rotation_order, kids(name)")
      .eq("family_id", session.familyId)
      .order("rotation_order"),
    supabase.from("dog_poop_state").select("next_order").eq("family_id", session.familyId).maybeSingle(),
    supabase.from("kids").select("pin_hash").eq("id", session.kidId).single()
  ]);

  const poopNextOrder = dogPoopState?.next_order || 1;
  const nextPoop =
    dogPoopRotation?.find((entry) => entry.rotation_order === poopNextOrder) || dogPoopRotation?.[0];
  const nextPoopKid = nextPoop
    ? Array.isArray(nextPoop.kids)
      ? nextPoop.kids[0]
      : nextPoop.kids
    : null;
  const isPoopTurn = nextPoop?.kid_id === session.kidId;

  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">H</span>
          <span>HomeCrew</span>
        </Link>
        <form method="post" action="/api/kid-logout">
          <button className="secondary" type="submit">
            Switch
          </button>
        </form>
      </nav>

      <section className="page-title stack">
        <span className="pill">Hi, {session.kidName}</span>
        <h1>Today</h1>
        <p>Finish a chore, mark it complete, and a parent can approve it.</p>
      </section>

      {!kidProfile?.pin_hash ? (
        <section className="panel stack" style={{ marginTop: 18 }}>
          <h2>Set your PIN</h2>
          <p className="muted">Next time you log in, use this PIN instead of the family PIN.</p>
          <form action={setKidPin} className="form">
            <div className="field">
              <label htmlFor="kid_pin">New PIN</label>
              <input id="kid_pin" name="kid_pin" inputMode="numeric" minLength={4} required />
            </div>
            <button type="submit">Save my PIN</button>
          </form>
        </section>
      ) : null}

      <section className="panel stack" style={{ marginTop: 18 }}>
        <h2>Dog poop alert</h2>
        {nextPoopKid ? (
          <>
            <div className="item-row">
              <strong>{isPoopTurn ? "You are next" : "Next pickup"}</strong>
              <span className="pill">{nextPoopKid.name} · 5 pts</span>
            </div>
            {isPoopTurn ? (
              <form action={markPoopPickedUp}>
                <button type="submit">I picked it up</button>
              </form>
            ) : null}
          </>
        ) : (
          <div className="empty">No dog poop rotation yet.</div>
        )}
      </section>

      <section className="grid two" style={{ marginTop: 18 }}>
        <div className="panel stack">
          <h2>Today’s chores</h2>
          {(chores as ChoreOccurrence[] | null)?.length ? (
            (chores as ChoreOccurrence[]).map((chore) => (
              <div className="item" key={`${chore.chore_id}-${chore.occurrence_date}`}>
                <div className="item-row">
                  <strong>{chore.title}</strong>
                  <span className="pill">{chore.points} pts</span>
                </div>
                {chore.status ? (
                  <p className="muted">Status: {chore.status}</p>
                ) : (
                  <form action={markChoreComplete} className="form">
                    <input type="hidden" name="chore_id" value={chore.chore_id} />
                    <input type="hidden" name="occurrence_date" value={chore.occurrence_date} />
                    <div className="field">
                      <label htmlFor={`note-${chore.chore_id}`}>Note</label>
                      <input id={`note-${chore.chore_id}`} name="note" placeholder="Optional" />
                    </div>
                    <button type="submit">Mark complete</button>
                  </form>
                )}
              </div>
            ))
          ) : (
            <div className="empty">No chores due today.</div>
          )}
        </div>

        <div className="panel stack">
          <h2>This week</h2>
          {events?.length ? (
            events.map((event) => (
              <div className="item" key={event.id}>
                <strong>{event.title}</strong>
                <p className="muted">
                  {weekdayName(event.event_date)}
                  {event.starts_at ? ` · ${event.starts_at.slice(0, 5)}` : ""}
                  {event.location ? ` · ${event.location}` : ""}
                </p>
              </div>
            ))
          ) : (
            <div className="empty">No events this week.</div>
          )}
        </div>
      </section>

      <section className="panel stack" style={{ marginTop: 14 }}>
        <h2>Leaderboard</h2>
        {leaderboard?.length ? (
          <div className="stack">
            {leaderboard.map((kid, index) => (
              <div className="item-row" key={kid.id}>
                <div className="item-row" style={{ justifyContent: "flex-start" }}>
                  <span className="pill">#{index + 1}</span>
                  <strong>{kid.name}</strong>
                </div>
                <span className="pill">{kid.points_balance} pts</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty">No points yet.</div>
        )}
      </section>
    </main>
  );
}
