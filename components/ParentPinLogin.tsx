export function ParentPinLogin({
  parents,
  error
}: {
  parents: { id: string; name: string }[];
  error?: string;
}) {
  return (
    <form className="panel form" method="post" action="/api/parent-login">
      <div className="field">
        <label htmlFor="name">Parent</label>
        <select id="name" name="name" required>
          <option value="">Choose parent</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.name}>
              {parent.name}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pin">Parent PIN</label>
        <input id="pin" name="pin" inputMode="numeric" minLength={4} required />
      </div>
      {error ? <p className="muted">That PIN did not match. Try again.</p> : null}
      <button type="submit">Open parent view</button>
    </form>
  );
}

export function ParentPinUnavailable() {
  return (
    <div className="panel stack">
      <span className="pill">Setup needed</span>
      <h2>Supabase is not connected yet</h2>
      <p className="muted">Add the environment values before parent sign in.</p>
    </div>
  );
}
