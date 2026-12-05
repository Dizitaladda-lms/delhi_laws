import { NextRequest } from "next/server";
import { apiError, apiSuccess } from "@/lib/blog/api-helpers";
import { getAuthUserFromRequest, isBlogEditorRole } from "@/lib/blog/auth";
import { listBlogs } from "@/lib/blog/store";
import { hasInjectionPattern } from "@/lib/blog/validation";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUserFromRequest(request);
    const isEditor = isBlogEditorRole(user?.role);

    const { searchParams } = new URL(request.url);
    const page = Number(searchParams.get("page") || "1");
    const limit = Number(searchParams.get("limit") || "9");
    const category = searchParams.get("category") || undefined;
    const statusParam = searchParams.get("status") || undefined;
    const search = searchParams.get("search") || undefined;
    const sort = searchParams.get("sort") === "oldest" ? "oldest" : "latest";

    if (search && hasInjectionPattern(search)) {
      return apiError("Invalid search query.", 400);
    }

    const status =
      isEditor && (statusParam === "published" || statusParam === "draft" || statusParam === "all")
        ? statusParam
        : isEditor
          ? "all"
          : "published";

    const data = await listBlogs({
      page,
      limit,
      category,
      status,
      search,
      sort,
      includeDrafts: isEditor,
    });

    const response = apiSuccess("Articles fetched successfully.", data);
    if (!isEditor) {
      response.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=120");
    }
    return response;
  } catch (error) {
    console.error("List blogs error:", error);
    return apiError("Failed to fetch articles.", 500);
  }
}
