import { z } from "zod";
import { BLOG_CONFIG } from "./config";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function isValidObjectId(id: string): boolean {
  return SAFE_ID_REGEX.test(id);
}

export function isValidSlug(slug: string): boolean {
  return SLUG_REGEX.test(slug) && slug.length >= 2 && slug.length <= 160;
}

/**
 * Checks for common SQL/NoSQL injection payloads in string inputs.
 */
export function hasInjectionPattern(value: string): boolean {
  return /\$where|\$ne|\$gt|\$lt|\$regex|\{\s*\$|\bUNION\s+SELECT\b/i.test(value);
}

export const blogCreateValidationSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Article title must be at least 3 characters.")
    .max(180, "Article title cannot exceed 180 characters."),
  slug: z
    .string()
    .trim()
    .max(160, "Slug cannot exceed 160 characters.")
    .optional(),
  content: z
    .string()
    .trim()
    .min(20, "Article content is required and must be at least 20 characters."),
  category: z
    .string()
    .trim()
    .min(2, "Category is required.")
    .max(80, "Category cannot exceed 80 characters."),
  metaTitle: z
    .string()
    .trim()
    .max(160, "Meta title cannot exceed 160 characters.")
    .optional()
    .nullable(),
  metaDesc: z
    .string()
    .trim()
    .max(320, "Meta description cannot exceed 320 characters.")
    .optional()
    .nullable(),
  keywords: z.union([z.array(z.string()), z.string()]).optional(),
  publisher: z.string().trim().max(120).optional().nullable(),
  author: z.string().trim().max(120).optional().nullable(),
  coverImage: z.string().trim().max(1000).optional().nullable(),
  ogTitle: z.string().trim().max(160).optional().nullable(),
  ogDesc: z.string().trim().max(320).optional().nullable(),
  ogImage: z.string().trim().max(1000).optional().nullable(),
  canonicalUrl: z.string().trim().max(1000).optional().nullable(),
  schema: z.unknown().optional(),
  status: z.enum(["published", "draft"]).optional().default("draft"),
  publishedAt: z.string().optional().nullable(),
});

export const blogUpdateValidationSchema = blogCreateValidationSchema.partial();

export function validateImageFile(file: {
  type: string;
  size: number;
  name?: string;
}): { valid: boolean; error?: string } {
  if (!BLOG_CONFIG.blog.allowedImageMimeTypes.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: "Invalid file format. Only JPG, PNG, and WEBP images are allowed.",
    };
  }
  if (file.size > BLOG_CONFIG.blog.maxUploadSizeBytes) {
    return {
      valid: false,
      error: `Image size exceeds the ${BLOG_CONFIG.blog.maxUploadSizeLabel} limit.`,
    };
  }
  return { valid: true };
}
