"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowser } from "@/lib/supabase";

export function AuthButton() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const supabase = getSupabaseBrowser();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (active && data.session) {
        window.location.assign("/parent/setup");
      }
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") {
        window.location.assign("/parent/setup");
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  async function signIn(formData: FormData) {
    setError("");
    const supabase = getSupabaseBrowser();
    const emailValue = String(formData.get("email"));
    const { error: authError } = await supabase.auth.signInWithOtp({
      email: emailValue,
      options: { emailRedirectTo: `${location.origin}/auth/callback?next=/parent/setup` }
    });

    if (authError) {
      setError(authError.message);
      return;
    }

    setEmail(emailValue);
    setSent(true);
  }

  if (sent) {
    return (
      <div className="panel stack">
        <span className="pill">Check email</span>
        <h2>Magic link sent</h2>
        <p className="muted">Open the link sent to {email} to finish signing in.</p>
      </div>
    );
  }

  return (
    <form action={signIn} className="panel form">
      <div className="field">
        <label htmlFor="email">Parent email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      {error ? <p className="muted">{error}</p> : null}
      <button type="submit">Send magic link</button>
    </form>
  );
}

export function AuthUnavailable() {
  return (
    <div className="panel stack">
      <span className="pill">Setup needed</span>
      <h2>Supabase is not connected yet</h2>
      <p className="muted">Add the environment values from `.env.example` before parent sign in.</p>
    </div>
  );
}
