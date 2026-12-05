import { NextRequest } from "next/server";
import { apiError, apiSuccess, requireBlogEditor } from "@/lib/blog/api-helpers";
import { getBlogById } from "@/lib/blog/store";
import { isValidObjectId } from "@/lib/blog/validation";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const auth = await requireBlogEditor(request);
  if ("response" in auth) return auth.response;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return apiError("Invalid article ID.", 400);
  }

  const article = await getBlogById(id);
  if (!article) {
    return apiError("Article not found.", 404);
  }

  return apiSuccess("Article fetched successfully.", { article });
}
