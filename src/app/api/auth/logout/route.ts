import { NextResponse } from "next/server";
import { BLOG_SESSION_COOKIE } from "@/lib/blog/auth";

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: "Logged out successfully.",
    data: null,
  });
  response.cookies.set(BLOG_SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
