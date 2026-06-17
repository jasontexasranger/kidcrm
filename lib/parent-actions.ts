"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getParentCookieName, verifyParentSession } from "@/lib/parent-session";
import { getSupabaseAdmin } from "@/lib/supabase";

const DOG_DUTY_POINTS = 5;

async function requireUser() {
  const cookieStore = await cookies();
  const session = verifyParentSession(cookieStore.get(getParentCookieName())?.value);

  if (!session) redirect("/login");
  return { supabase: getSupabaseAdmin(), session };
}

async function requireFamilyId() {
  const { supabase, session } = await requireUser();
  const { data: profile, error } = await supabase
    .from("parent_accounts")
    .select("family_id")
    .eq("id", session.parentId)
    .single();

  if (error || !profile?.family_id) redirect("/parent/setup");
  return { supabase, familyId: profile.family_id as string };
}

export async function createFamily(formData: FormData) {
  const { supabase, session } = await requireUser();
  const name = String(formData.get("name"));
  const slug = String(formData.get("slug")).toLowerCase().trim();
  const pin = String(formData.get("pin"));

  const { error } = await supabase.rpc("create_family_for_parent", {
    parent_account_id: session.parentId,
    family_name: name,
    family_slug: slug,
    family_pin: pin
  });

  if (error) throw new Error(error.message);
  redirect("/parent/dashboard");
}

export async function createKid(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const name = String(formData.get("name"));
  const { error } = await supabase.from("kids").insert({ family_id: familyId, name });
  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function createChore(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const title = String(formData.get("title"));
  const kidId = String(formData.get("kid_id"));
  const dueDate = String(formData.get("due_date"));
  const recurrence = String(formData.get("recurrence"));
  const points = cleanPoints(formData.get("points"));

  const { error } = await supabase.from("chores").insert({
    title,
    family_id: familyId,
    kid_id: kidId,
    due_date: dueDate,
    recurrence,
    points
  });

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

function cleanPoints(value: FormDataEntryValue | null) {
  const rawPoints = Number(value || 1);
  return Number.isFinite(rawPoints) ? Math.max(0, Math.floor(rawPoints)) : 1;
}

export async function updateChore(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const choreId = String(formData.get("chore_id"));
  const title = String(formData.get("title"));
  const kidId = String(formData.get("kid_id"));
  const dueDate = String(formData.get("due_date"));
  const recurrence = String(formData.get("recurrence"));
  const points = cleanPoints(formData.get("points"));

  const { error } = await supabase
    .from("chores")
    .update({
      title,
      kid_id: kidId,
      due_date: dueDate,
      recurrence,
      points
    })
    .eq("id", choreId)
    .eq("family_id", familyId);

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function deleteChore(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const choreId = String(formData.get("chore_id"));

  const { error } = await supabase
    .from("chores")
    .delete()
    .eq("id", choreId)
    .eq("family_id", familyId);

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function createEvent(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const title = String(formData.get("title"));
  const eventDate = String(formData.get("event_date"));
  const startsAt = String(formData.get("starts_at") || "");
  const location = String(formData.get("location") || "");

  const { error } = await supabase.from("schedule_events").insert({
    title,
    family_id: familyId,
    event_date: eventDate,
    starts_at: startsAt || null,
    location: location || null
  });

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function approveCompletion(formData: FormData) {
  const { supabase } = await requireFamilyId();
  const completionId = String(formData.get("completion_id"));
  const { error } = await supabase
    .from("chore_completions")
    .update({ status: "approved", approved_at: new Date().toISOString() })
    .eq("id", completionId);

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

export async function rejectCompletion(formData: FormData) {
  const { supabase } = await requireFamilyId();
  const completionId = String(formData.get("completion_id"));
  const { error } = await supabase
    .from("chore_completions")
    .update({ status: "rejected" })
    .eq("id", completionId);

  if (error) throw new Error(error.message);
  revalidatePath("/parent/dashboard");
}

function orderedKidIds(formData: FormData, fieldName: string) {
  const seen = new Set<string>();
  return formData
    .getAll(fieldName)
    .map((value) => String(value))
    .filter((value) => {
      if (!value || seen.has(value)) return false;
      seen.add(value);
      return true;
    });
}

export async function saveDogFeedingRotation(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const kidIds = orderedKidIds(formData, "feeding_kid_ids");

  const { error: deleteError } = await supabase
    .from("dog_feeding_rotation")
    .delete()
    .eq("family_id", familyId);
  if (deleteError) throw new Error(deleteError.message);

  if (kidIds.length) {
    const { error } = await supabase.from("dog_feeding_rotation").insert(
      kidIds.map((kidId, index) => ({
        family_id: familyId,
        kid_id: kidId,
        rotation_order: index + 1
      }))
    );
    if (error) throw new Error(error.message);
  }

  revalidatePath("/parent/dashboard");
}

export async function generateDogFeedingSchedule(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const startDate = String(formData.get("feeding_start_date"));
  const daysRaw = Number(formData.get("feeding_days") || 7);
  const days = Number.isFinite(daysRaw) ? Math.min(31, Math.max(1, Math.floor(daysRaw))) : 7;
  const morningTime = String(formData.get("feeding_morning_time") || "07:00");
  const nightTime = String(formData.get("feeding_night_time") || "18:00");

  const { data: rotation, error: rotationError } = await supabase
    .from("dog_feeding_rotation")
    .select("kid_id, rotation_order, kids(name)")
    .eq("family_id", familyId)
    .order("rotation_order");

  if (rotationError) throw new Error(rotationError.message);
  if (!rotation?.length) throw new Error("Add kids to the dog feeding rotation first.");

  const start = new Date(`${startDate}T12:00:00`);
  const duties = Array.from({ length: days }).flatMap((_, dayIndex) => {
    const date = new Date(start);
    date.setDate(start.getDate() + dayIndex);
    const eventDate = date.toISOString().slice(0, 10);

    return [
      { label: "Morning", startsAt: morningTime || "07:00", rotationIndex: dayIndex * 2 },
      { label: "Night", startsAt: nightTime || "18:00", rotationIndex: dayIndex * 2 + 1 }
    ].map((duty) => {
      const assignee = rotation[duty.rotationIndex % rotation.length];
      const kid = Array.isArray(assignee.kids) ? assignee.kids[0] : assignee.kids;
      const title = `Feed dogs (${duty.label}): ${kid?.name || "Dog duty"}`;

      return {
        event: {
          family_id: familyId,
          title,
          event_date: eventDate,
          starts_at: duty.startsAt,
          location: "Home"
        },
        chore: {
          family_id: familyId,
          kid_id: assignee.kid_id,
          title: `Feed dogs (${duty.label})`,
          due_date: eventDate,
          recurrence: "none",
          points: DOG_DUTY_POINTS
        }
      };
    });
  });

  const { error: eventError } = await supabase.from("schedule_events").insert(duties.map((duty) => duty.event));
  if (eventError) throw new Error(eventError.message);

  const { error: choreError } = await supabase.from("chores").insert(duties.map((duty) => duty.chore));
  if (choreError) throw new Error(choreError.message);

  revalidatePath("/parent/dashboard");
}

export async function saveDogPoopRotation(formData: FormData) {
  const { supabase, familyId } = await requireFamilyId();
  const kidIds = orderedKidIds(formData, "poop_kid_ids");

  const { error: deleteError } = await supabase
    .from("dog_poop_rotation")
    .delete()
    .eq("family_id", familyId);
  if (deleteError) throw new Error(deleteError.message);

  if (kidIds.length) {
    const { error } = await supabase.from("dog_poop_rotation").insert(
      kidIds.map((kidId, index) => ({
        family_id: familyId,
        kid_id: kidId,
        rotation_order: index + 1
      }))
    );
    if (error) throw new Error(error.message);
  }

  const { error: stateError } = await supabase
    .from("dog_poop_state")
    .upsert({ family_id: familyId, next_order: 1 }, { onConflict: "family_id" });
  if (stateError) throw new Error(stateError.message);

  revalidatePath("/parent/dashboard");
}
