import { NextRequest } from "next/server";
import { apiError, apiSuccess, parseBlogPayload, requireBlogEditor } from "@/lib/blog/api-helpers";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { validateAndNormalizeSchema } from "@/lib/blog/schema";
import { syncStaticSitemap } from "@/lib/blog/sitemap-sync";
import { createBlog } from "@/lib/blog/store";
import { uploadBlogImage } from "@/lib/blog/upload";
import {
  blogCreateValidationSchema,
  hasInjectionPattern,
  isValidSlug,
} from "@/lib/blog/validation";
import { slugify } from "@/lib/blog/sanitize";

export async function POST(request: NextRequest) {
  const auth = await requireBlogEditor(request);
  if ("response" in auth) return auth.response;

  try {
    const { fields, coverImageFile } = await parseBlogPayload(request);

    for (const val of Object.values(fields)) {
      if (typeof val === "string" && hasInjectionPattern(val)) {
        return apiError("Invalid characters detected in request payload.", 400);
      }
    }

    const parsed = blogCreateValidationSchema.safeParse(fields);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return apiError(firstIssue?.message || "Invalid article fields.", 400);
    }

    const data = parsed.data;
    if (data.slug && data.slug.trim()) {
      const normalized = slugify(data.slug);
      if (!isValidSlug(normalized)) {
        return apiError("URL slug must contain only lowercase letters, numbers, and hyphens.", 400);
      }
    }

    const schemaResult = validateAndNormalizeSchema(data.schema);
    if (!schemaResult.valid) {
      return apiError(schemaResult.error || "Invalid JSON-LD schema.", 400);
    }

    let coverImageUrl = data.coverImage || null;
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

    const article = await createBlog({
      ...data,
      coverImage: coverImageUrl,
      schema: schemaResult.normalized,
    });

    const sitemapUrl = await syncStaticSitemap(article.slug);
    const liveUrl = `${BLOG_CONFIG.siteUrl}/blog/${article.slug}`;

    return apiSuccess(
      article.status === "published"
        ? "Article published successfully."
        : "Article saved as draft.",
      {
        article,
        liveUrl,
        sitemapUrl,
      },
      201
    );
  } catch (error) {
    console.error("Create blog error:", error);
    return apiError("Failed to create article.", 500);
  }
}
