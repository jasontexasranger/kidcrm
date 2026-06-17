import { NextResponse } from "next/server";
import { getKidCookieName } from "@/lib/kid-session";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/kid", request.url));
  response.cookies.delete(getKidCookieName());
  return response;
}
