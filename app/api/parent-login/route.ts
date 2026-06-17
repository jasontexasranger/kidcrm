import { NextResponse } from "next/server";
import { hasSupabaseAdminEnv } from "@/lib/env";
import { getParentCookieName, signParentSession } from "@/lib/parent-session";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function POST(request: Request) {
  if (!hasSupabaseAdminEnv()) {
    return NextResponse.redirect(new URL("/setup-required", request.url));
  }

  const formData = await request.formData();
  const name = String(formData.get("name"));
  const pin = String(formData.get("pin"));
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase.rpc("verify_parent_pin", {
    parent_name: name,
    parent_pin: pin
  });

  const parent = Array.isArray(data) ? data[0] : null;
  if (error || !parent) {
    return NextResponse.redirect(new URL("/login?error=pin", request.url));
  }

  const token = signParentSession({
    parentId: parent.parent_id,
    parentName: parent.parent_name,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 30
  });

  const response = NextResponse.redirect(new URL(parent.family_id ? "/parent/dashboard" : "/parent/setup", request.url));
  response.cookies.set(getParentCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
  return response;
}
