import { NextResponse } from "next/server";
import { getParentCookieName } from "@/lib/parent-session";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login", request.url));
  response.cookies.delete(getParentCookieName());
  return response;
}
