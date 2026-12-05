import { NextRequest } from "next/server";
import { apiError, apiSuccess, requireBlogEditor } from "@/lib/blog/api-helpers";
import { uploadBlogImage } from "@/lib/blog/upload";

export async function POST(request: NextRequest) {
  const auth = await requireBlogEditor(request);
  if ("response" in auth) return auth.response;

  try {
    const formData = await request.formData();
    const file = (formData.get("image") || formData.get("file")) as File | null;
    const folder = (formData.get("folder") as string | null) || "inline";

    if (!file || !(file instanceof File) || file.size === 0) {
      return apiError("Please select an image file to upload.", 400);
    }

    const uploaded = await uploadBlogImage(file, folder);
    return apiSuccess("Image uploaded successfully.", uploaded, 201);
  } catch (error) {
    return apiError(
      error instanceof Error ? error.message : "Image upload failed.",
      400
    );
  }
}
