import { NextRequest } from "next/server";
import { apiError, apiSuccess, parseBlogPayload, requireBlogEditor } from "@/lib/blog/api-helpers";
import { getAuthUserFromRequest, isBlogEditorRole } from "@/lib/blog/auth";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { validateAndNormalizeSchema } from "@/lib/blog/schema";
import { syncStaticSitemap } from "@/lib/blog/sitemap-sync";
import { deleteBlog, getBlogById, getBlogBySlug, updateBlog } from "@/lib/blog/store";
import { deleteBlogImage, uploadBlogImage } from "@/lib/blog/upload";
import {
  blogUpdateValidationSchema,
  hasInjectionPattern,
  isValidObjectId,
  isValidSlug,
} from "@/lib/blog/validation";
import { slugify } from "@/lib/blog/sanitize";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  if (!slug || hasInjectionPattern(slug)) {
    return apiError("Invalid article slug.", 400);
  }

  const user = await getAuthUserFromRequest(request);
  const isEditor = isBlogEditorRole(user?.role);

  const article = await getBlogBySlug(slug, isEditor);
  if (!article) {
    return apiError("Article not found.", 404);
  }

  return apiSuccess("Article fetched successfully.", { article });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const auth = await requireBlogEditor(request);
  if ("response" in auth) return auth.response;

  const { slug: id } = await params;
  if (!isValidObjectId(id)) {
    return apiError("Invalid article ID.", 400);
  }

  try {
    const existing = await getBlogById(id);
    if (!existing) {
      return apiError("Article not found.", 404);
    }

    const { fields, coverImageFile } = await parseBlogPayload(request);
    for (const val of Object.values(fields)) {
      if (typeof val === "string" && hasInjectionPattern(val)) {
        return apiError("Invalid characters detected in request payload.", 400);
      }
    }

    const parsed = blogUpdateValidationSchema.safeParse(fields);
    if (!parsed.success) {
      return apiError(parsed.error.issues[0]?.message || "Invalid update payload.", 400);
    }

    const data = parsed.data;
    if (data.slug && data.slug.trim()) {
      const normalized = slugify(data.slug);
      if (!isValidSlug(normalized)) {
        return apiError("Invalid URL slug format.", 400);
      }
    }

    let normalizedSchema = existing.schema;
    if (data.schema !== undefined) {
      const schemaResult = validateAndNormalizeSchema(data.schema);
      if (!schemaResult.valid) {
        return apiError(schemaResult.error || "Invalid JSON-LD schema.", 400);
      }
      normalizedSchema = schemaResult.normalized;
    }

    let coverImageUrl =
      data.coverImage !== undefined ? data.coverImage : existing.coverImage;
    if (coverImageFile) {
      try {
        const uploaded = await uploadBlogImage(coverImageFile, "covers");
        coverImageUrl = uploaded.url;
      } catch (err) {
        return apiError(
          err instanceof Error ? err.message : "Cover image upload failed.",
          400
        );
      }
    }

    // Cleanup old cover image if replaced or removed
    if (
      existing.coverImage &&
      existing.coverImage !== coverImageUrl &&
      (coverImageFile || data.coverImage === null || data.coverImage === "")
    ) {
      await deleteBlogImage(existing.coverImage);
    }

    const updated = await updateBlog(id, {
      ...data,
      coverImage: coverImageUrl,
      schema: normalizedSchema,
    });
    if (!updated) {
      return apiError("Article not found.", 404);
    }

    const sitemapUrl = await syncStaticSitemap(updated.slug);
    return apiSuccess("Article updated successfully.", {
      article: updated,
      liveUrl: `${BLOG_CONFIG.siteUrl}/blog/${updated.slug}`,
      sitemapUrl,
    });
  } catch (error) {
    console.error("Update blog error:", error);
    return apiError("Failed to update article.", 500);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const auth = await requireBlogEditor(request);
  if ("response" in auth) return auth.response;

  const { slug: id } = await params;
  if (!isValidObjectId(id)) {
    return apiError("Invalid article ID.", 400);
  }

  try {
    const deleted = await deleteBlog(id);
    if (!deleted) {
      return apiError("Article not found.", 404);
    }

    if (deleted.coverImage) {
      await deleteBlogImage(deleted.coverImage);
    }

    const sitemapUrl = await syncStaticSitemap(deleted.slug);
    return apiSuccess("Article deleted successfully.", {
      id: deleted.id,
      slug: deleted.slug,
      sitemapUrl,
    });
  } catch (error) {
    console.error("Delete blog error:", error);
    return apiError("Failed to delete article.", 500);
  }
}
