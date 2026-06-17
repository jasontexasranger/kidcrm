import Link from "next/link";
import { redirect } from "next/navigation";
import {
  approveCompletion,
  createChore,
  createEvent,
  createKid,
  deleteChore,
  generateDogFeedingSchedule,
  rejectCompletion,
  saveDogFeedingRotation,
  saveDogPoopRotation,
  updateChore
} from "@/lib/parent-actions";
import { addDaysISO, todayISO, weekdayName } from "@/lib/dates";
import { hasSupabaseAdminEnv } from "@/lib/env";
import { getParentCookieName, verifyParentSession } from "@/lib/parent-session";
import { getSupabaseAdmin } from "@/lib/supabase";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function ParentDashboardPage() {
  if (!hasSupabaseAdminEnv()) redirect("/setup-required");

  const cookieStore = await cookies();
  const session = verifyParentSession(cookieStore.get(getParentCookieName())?.value);
  if (!session) redirect("/login");

  const supabase = getSupabaseAdmin();

  const { data: profile } = await supabase
    .from("parent_accounts")
    .select("family_id, families(name, slug)")
    .eq("id", session.parentId)
    .single();

  if (!profile?.family_id) redirect("/parent/setup");

  const start = todayISO();
  const end = addDaysISO(7);

  const [
    { data: kids },
    { data: chores },
    { data: events },
    { data: completions },
    { data: dogFeedingRotation },
    { data: dogPoopRotation },
    { data: dogPoopState }
  ] = await Promise.all([
      supabase.from("kids").select("*").order("name"),
      supabase.from("chores").select("*, kids(name)").order("due_date"),
      supabase
        .from("schedule_events")
        .select("*")
        .gte("event_date", start)
        .lte("event_date", end)
        .order("event_date"),
      supabase
        .from("chore_completions")
        .select("*, chores(title, points), kids(name)")
        .eq("status", "pending")
        .order("completed_at", { ascending: false }),
      supabase
        .from("dog_feeding_rotation")
        .select("*, kids(name)")
        .order("rotation_order"),
      supabase
        .from("dog_poop_rotation")
        .select("*, kids(name)")
        .order("rotation_order"),
      supabase.from("dog_poop_state").select("*").eq("family_id", profile.family_id).maybeSingle()
    ]);

  const family = Array.isArray(profile.families) ? profile.families[0] : profile.families;
  const poopNextOrder = dogPoopState?.next_order || 1;
  const nextPoop = dogPoopRotation?.find((entry) => entry.rotation_order === poopNextOrder);

  return (
    <main className="app-shell">
      <nav className="topbar">
        <Link className="brand" href="/">
          <span className="brand-mark">H</span>
          <span>HomeCrew</span>
        </Link>
        <Link className="button secondary" href="/kid">
          Kid view
        </Link>
        <form method="post" action="/api/parent-logout">
          <button className="secondary" type="submit">
            Sign out
          </button>
        </form>
      </nav>

      <section className="page-title stack">
        <span className="pill">Parent dashboard</span>
        <h1>{family?.name}</h1>
        <p>
          {session.parentName} · Family code: <strong>{family?.slug}</strong>
        </p>
      </section>

      <div className="tabs">
        <a href="#chores">Chores</a>
        <a href="#schedule">Schedule</a>
        <a href="#dogs">Dogs</a>
      </div>

      <section className="grid two">
        <div className="panel stack">
          <h2>Add a kid</h2>
          <form action={createKid} className="form">
            <div className="field">
              <label htmlFor="kid-name">Kid name</label>
              <input id="kid-name" name="name" required />
            </div>
            <button type="submit">Add kid</button>
          </form>
          <div className="stack">
            {kids?.length ? (
              kids.map((kid) => (
                <div className="item-row" key={kid.id}>
                  <span>{kid.name}</span>
                  <span className="pill">{kid.points_balance} pts</span>
                </div>
              ))
            ) : (
              <div className="empty">Add your first kid to assign chores.</div>
            )}
          </div>
        </div>

        <div id="chores" className="panel stack">
          <h2>Create a chore</h2>
          <p className="muted">
            Assign a point value now. Points are saved with the chore and awarded after parent
            approval.
          </p>
          <form action={createChore} className="form">
            <div className="field">
              <label htmlFor="title">Chore</label>
              <input id="title" name="title" placeholder="Unload dishwasher" required />
            </div>
            <div className="grid two">
              <div className="field">
                <label htmlFor="kid_id">Kid</label>
                <select id="kid_id" name="kid_id" required>
                  <option value="">Choose</option>
                  {kids?.map((kid) => (
                    <option key={kid.id} value={kid.id}>
                      {kid.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="due_date">Due</label>
                <input id="due_date" name="due_date" type="date" defaultValue={start} required />
              </div>
            </div>
            <div className="grid two">
              <div className="field">
                <label htmlFor="recurrence">Repeat</label>
                <select id="recurrence" name="recurrence" defaultValue="none">
                  <option value="none">One time</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="points">Point value</label>
                <input id="points" name="points" type="number" min="0" step="1" defaultValue="1" />
              </div>
            </div>
            <button type="submit">Save chore</button>
          </form>
        </div>
      </section>

      <section className="grid two" style={{ marginTop: 14 }}>
        <div className="panel stack">
          <h2>Pending approvals</h2>
          {completions?.length ? (
            completions.map((completion) => (
              <div className="item" key={completion.id}>
                <div>
                  <strong>{completion.chores?.title}</strong>
                  <p className="muted">
                    {completion.kids?.name} marked complete for {completion.chores?.points} pts
                  </p>
                </div>
                <div className="item-row">
                  <form action={approveCompletion}>
                    <input type="hidden" name="completion_id" value={completion.id} />
                    <button type="submit">Approve</button>
                  </form>
                  <form action={rejectCompletion}>
                    <input type="hidden" name="completion_id" value={completion.id} />
                    <button className="danger" type="submit">
                      Send back
                    </button>
                  </form>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">No chores are waiting for approval.</div>
          )}
        </div>

        <div id="schedule" className="panel stack">
          <h2>Add a schedule event</h2>
          <form action={createEvent} className="form">
            <div className="field">
              <label htmlFor="event-title">Event</label>
              <input id="event-title" name="title" placeholder="Soccer practice" required />
            </div>
            <div className="grid two">
              <div className="field">
                <label htmlFor="event-date">Date</label>
                <input id="event-date" name="event_date" type="date" defaultValue={start} required />
              </div>
              <div className="field">
                <label htmlFor="starts-at">Time</label>
                <input id="starts-at" name="starts_at" type="time" />
              </div>
            </div>
            <div className="field">
              <label htmlFor="location">Location</label>
              <input id="location" name="location" />
            </div>
            <button type="submit">Save event</button>
          </form>
        </div>
      </section>

      <section className="grid two" style={{ marginTop: 14 }}>
        <div className="panel stack">
          <h2>Current chores</h2>
          {chores?.length ? (
            chores.map((chore) => (
              <div className="item" key={chore.id}>
                <div className="item-row">
                  <strong>{chore.title}</strong>
                  <span className="pill">Value: {chore.points} pts</span>
                </div>
                <p className="muted">
                  {chore.kids?.name} · {weekdayName(chore.due_date)} · {chore.recurrence}
                </p>
                <form action={updateChore} className="form">
                  <input type="hidden" name="chore_id" value={chore.id} />
                  <div className="field">
                    <label htmlFor={`edit-title-${chore.id}`}>Chore</label>
                    <input id={`edit-title-${chore.id}`} name="title" defaultValue={chore.title} required />
                  </div>
                  <div className="grid two">
                    <div className="field">
                      <label htmlFor={`edit-kid-${chore.id}`}>Kid</label>
                      <select id={`edit-kid-${chore.id}`} name="kid_id" defaultValue={chore.kid_id} required>
                        {kids?.map((kid) => (
                          <option key={kid.id} value={kid.id}>
                            {kid.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`edit-due-${chore.id}`}>Due</label>
                      <input
                        id={`edit-due-${chore.id}`}
                        name="due_date"
                        type="date"
                        defaultValue={chore.due_date}
                        required
                      />
                    </div>
                  </div>
                  <div className="grid two">
                    <div className="field">
                      <label htmlFor={`edit-recurrence-${chore.id}`}>Repeat</label>
                      <select
                        id={`edit-recurrence-${chore.id}`}
                        name="recurrence"
                        defaultValue={chore.recurrence}
                      >
                        <option value="none">One time</option>
                        <option value="daily">Daily</option>
                        <option value="weekly">Weekly</option>
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`edit-points-${chore.id}`}>Point value</label>
                      <input
                        id={`edit-points-${chore.id}`}
                        name="points"
                        type="number"
                        min="0"
                        step="1"
                        defaultValue={chore.points}
                      />
                    </div>
                  </div>
                  <button type="submit">Save changes</button>
                </form>
                <form action={deleteChore}>
                  <input type="hidden" name="chore_id" value={chore.id} />
                  <button className="danger" type="submit">
                    Delete chore
                  </button>
                </form>
              </div>
            ))
          ) : (
            <div className="empty">No chores yet.</div>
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

      <section id="dogs" className="grid two" style={{ marginTop: 14 }}>
        <div className="panel stack">
          <h2>Dog feeding rotation</h2>
          <p className="muted">
            Set the order, then generate morning and night feeding chores into the schedule. Each
            feeding is worth 5 pts after approval.
          </p>
          {kids?.length ? (
            <>
              <form action={saveDogFeedingRotation} className="form">
                {kids.map((_, index) => {
                  const selected = dogFeedingRotation?.[index]?.kid_id || "";
                  return (
                    <div className="field" key={`feeding-${index}`}>
                      <label htmlFor={`feeding-${index}`}>Order {index + 1}</label>
                      <select id={`feeding-${index}`} name="feeding_kid_ids" defaultValue={selected}>
                        <option value="">Skip</option>
                        {kids.map((kid) => (
                          <option key={kid.id} value={kid.id}>
                            {kid.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
                <button type="submit">Save feeding order</button>
              </form>

              <form action={generateDogFeedingSchedule} className="form">
                <div className="grid two">
                  <div className="field">
                    <label htmlFor="feeding_start_date">Start date</label>
                    <input
                      id="feeding_start_date"
                      name="feeding_start_date"
                      type="date"
                      defaultValue={start}
                      required
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="feeding_days">Days to add</label>
                    <input id="feeding_days" name="feeding_days" type="number" min="1" max="31" defaultValue="7" />
                  </div>
                </div>
                <div className="grid two">
                  <div className="field">
                    <label htmlFor="feeding_morning_time">Morning feed</label>
                    <input
                      id="feeding_morning_time"
                      name="feeding_morning_time"
                      type="time"
                      defaultValue="07:00"
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="feeding_night_time">Night feed</label>
                    <input
                      id="feeding_night_time"
                      name="feeding_night_time"
                      type="time"
                      defaultValue="18:00"
                    />
                  </div>
                </div>
                <button className="secondary" type="submit">
                  Populate schedule + chores
                </button>
              </form>
            </>
          ) : (
            <div className="empty">Add kids first, then set a dog feeding order.</div>
          )}
        </div>

        <div className="panel stack">
          <h2>Dog poop rotation</h2>
          <p className="muted">
            Kids see who is next. The current kid can mark it picked up for 5 pts.
          </p>
          {nextPoop ? (
            <div className="item-row">
              <strong>Next poop pickup</strong>
              <span className="pill">
                {(Array.isArray(nextPoop.kids) ? nextPoop.kids[0] : nextPoop.kids)?.name}
              </span>
            </div>
          ) : (
            <div className="empty">No poop rotation yet.</div>
          )}
          {kids?.length ? (
            <form action={saveDogPoopRotation} className="form">
              {kids.map((_, index) => {
                const selected = dogPoopRotation?.[index]?.kid_id || "";
                return (
                  <div className="field" key={`poop-${index}`}>
                    <label htmlFor={`poop-${index}`}>Order {index + 1}</label>
                    <select id={`poop-${index}`} name="poop_kid_ids" defaultValue={selected}>
                      <option value="">Skip</option>
                      {kids.map((kid) => (
                        <option key={kid.id} value={kid.id}>
                          {kid.name}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
              <button type="submit">Save poop order</button>
            </form>
          ) : null}
        </div>
      </section>
    </main>
  );
}
