import { NextResponse } from "next/server";
import { getAuthUserFromRequest, isBlogEditorRole } from "./auth";
import type { ApiResponse, AuthUser } from "./types";

export function apiSuccess<T>(message: string, data: T, status = 200) {
  const body: ApiResponse<T> = { success: true, message, data };
  return NextResponse.json(body, { status });
}

export function apiError(message: string, status = 400) {
  const body: ApiResponse<null> = { success: false, message, data: null };
  return NextResponse.json(body, { status });
}

export async function requireBlogEditor(
  request: Request
): Promise<{ user: AuthUser } | { response: NextResponse }> {
  const user = await getAuthUserFromRequest(request);
  if (!user) {
    return { response: apiError("Unauthorized. Please sign in.", 401) };
  }
  if (!isBlogEditorRole(user.role)) {
    return {
      response: apiError("Forbidden. Admin or SEO Admin role required.", 403),
    };
  }
  return { user };
}

export async function parseBlogPayload(request: Request): Promise<{
  fields: Record<string, unknown>;
  coverImageFile: File | null;
}> {
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("multipart/form-data")) {
    const formData = await request.formData();
    const fields: Record<string, unknown> = {};
    let coverImageFile: File | null = null;

    for (const [key, value] of formData.entries()) {
      if (key === "coverImageFile" || (key === "coverImage" && value instanceof File)) {
        if (value instanceof File && value.size > 0) {
          coverImageFile = value;
        }
      } else if (typeof value === "string") {
        fields[key] = value;
      }
    }
    return { fields, coverImageFile };
  }

  const json = (await request.json()) as Record<string, unknown>;
  return { fields: json, coverImageFile: null };
}
