import { NextResponse } from "next/server";
import { hasSupabaseAdminEnv } from "@/lib/env";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getKidCookieName, signKidSession } from "@/lib/kid-session";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const familyCode = searchParams.get("family")?.toLowerCase().trim();

  if (!hasSupabaseAdminEnv()) {
    return NextResponse.json({ kids: [], error: "setup_required" }, { status: 503 });
  }

  if (!familyCode) {
    return NextResponse.json({ kids: [] });
  }

  const supabase = getSupabaseAdmin();
  const { data: family } = await supabase
    .from("families")
    .select("id")
    .eq("slug", familyCode)
    .single();

  if (!family) {
    return NextResponse.json({ kids: [] });
  }

  const { data: kids } = await supabase
    .from("kids")
    .select("id, name, pin_hash")
    .eq("family_id", family.id)
    .order("name");

  return NextResponse.json({
    kids: (kids || []).map((kid) => ({
      id: kid.id,
      name: kid.name,
      has_pin: Boolean(kid.pin_hash)
    }))
  });
}

export async function POST(request: Request) {
  const formData = await request.formData();
  const familyCode = String(formData.get("family")).toLowerCase().trim();
  const kidId = String(formData.get("kid_id"));
  const pin = String(formData.get("pin"));

  if (!hasSupabaseAdminEnv()) {
    return NextResponse.redirect(new URL("/setup-required", request.url));
  }

  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase.rpc("verify_kid_pin", {
    family_slug: familyCode,
    selected_kid_id: kidId,
    family_pin: pin
  });

  const kid = Array.isArray(data) ? data[0] : null;
  if (error || !kid) {
    return NextResponse.redirect(new URL("/kid?error=pin", request.url));
  }

  const token = signKidSession({
    familyId: kid.family_id,
    kidId: kid.kid_id,
    kidName: kid.kid_name,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 14
  });

  const response = NextResponse.redirect(new URL("/kid/today", request.url));
  response.cookies.set(getKidCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 14
  });
  return response;
}
