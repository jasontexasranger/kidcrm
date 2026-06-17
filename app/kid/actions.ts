"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getKidCookieName, verifyKidSession } from "@/lib/kid-session";

const DOG_DUTY_POINTS = 5;

export async function markChoreComplete(formData: FormData) {
  const cookieStore = await cookies();
  const session = verifyKidSession(cookieStore.get(getKidCookieName())?.value);
  if (!session) redirect("/kid");

  const choreId = String(formData.get("chore_id"));
  const occurrenceDate = String(formData.get("occurrence_date"));
  const note = String(formData.get("note") || "");
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from("chore_completions").upsert(
    {
      family_id: session.familyId,
      kid_id: session.kidId,
      chore_id: choreId,
      occurrence_date: occurrenceDate,
      note: note || null,
      status: "pending",
      completed_at: new Date().toISOString()
    },
    { onConflict: "chore_id,kid_id,occurrence_date" }
  );

  if (error) throw new Error(error.message);
  revalidatePath("/kid/today");
}

export async function markPoopPickedUp() {
  const cookieStore = await cookies();
  const session = verifyKidSession(cookieStore.get(getKidCookieName())?.value);
  if (!session) redirect("/kid");

  const supabase = getSupabaseAdmin();
  const { data: rotation, error: rotationError } = await supabase
    .from("dog_poop_rotation")
    .select("kid_id, rotation_order")
    .eq("family_id", session.familyId)
    .order("rotation_order");

  if (rotationError) throw new Error(rotationError.message);
  if (!rotation?.length) return;

  const { data: state, error: stateError } = await supabase
    .from("dog_poop_state")
    .select("next_order")
    .eq("family_id", session.familyId)
    .single();

  if (stateError) throw new Error(stateError.message);

  const currentOrder = state?.next_order || 1;
  const current = rotation.find((entry) => entry.rotation_order === currentOrder) || rotation[0];

  if (current.kid_id !== session.kidId) {
    throw new Error("It is not this kid's poop turn.");
  }

  const currentIndex = rotation.findIndex((entry) => entry.rotation_order === current.rotation_order);
  const next = rotation[(currentIndex + 1) % rotation.length];
  const [{ error: stateUpdateError }, { error: pointsError }] = await Promise.all([
    supabase
      .from("dog_poop_state")
      .upsert(
        {
          family_id: session.familyId,
          next_order: next.rotation_order,
          updated_at: new Date().toISOString()
        },
        { onConflict: "family_id" }
      ),
    supabase.rpc("award_kid_points", {
      selected_kid_id: session.kidId,
      point_amount: DOG_DUTY_POINTS
    })
  ]);

  if (stateUpdateError) throw new Error(stateUpdateError.message);
  if (pointsError) throw new Error(pointsError.message);
  revalidatePath("/kid/today");
}

export async function setKidPin(formData: FormData) {
  const cookieStore = await cookies();
  const session = verifyKidSession(cookieStore.get(getKidCookieName())?.value);
  if (!session) redirect("/kid");

  const pin = String(formData.get("kid_pin") || "");
  if (pin.length < 4) {
    throw new Error("PIN must be at least 4 digits.");
  }

  const supabase = getSupabaseAdmin();
  const { error } = await supabase.rpc("set_kid_pin", {
    selected_kid_id: session.kidId,
    kid_pin: pin
  });

  if (error) throw new Error(error.message);
  revalidatePath("/kid/today");
}
