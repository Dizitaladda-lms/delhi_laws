import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/blog/auth";

export async function GET(request: NextRequest) {
  const user = await getAuthUserFromRequest(request);
  if (!user) {
    return NextResponse.json(
      { success: false, message: "Not authenticated.", data: null },
      { status: 401 }
    );
  }
  return NextResponse.json({
    success: true,
    message: "Session active.",
    data: { user },
  });
}
