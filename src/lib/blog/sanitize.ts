import sanitizeHtml from "sanitize-html";
import type { TocHeading } from "./types";

const ALLOWED_IFRAME_HOSTS = [
  "www.youtube.com",
  "youtube.com",
  "www.youtube-nocookie.com",
  "player.vimeo.com",
];

/**
 * Strips all HTML tags and unsafe control characters for plain-text fields
 * such as title, metaTitle, metaDesc, author, publisher, and category.
 */
export function sanitizePlainText(input: unknown): string {
  if (typeof input !== "string") return "";
  const stripped = sanitizeHtml(input, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return stripped
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates a URL-safe slug from any string.
 */
export function slugify(input: string): string {
  const plain = sanitizePlainText(input)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return plain || "untitled-article";
}

function isSafeImageSrc(src: string): boolean {
  if (!src) return false;
  if (src.startsWith("/")) return !src.startsWith("//");
  try {
    const parsed = new URL(src);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Allowlist-based HTML sanitizer for rich article content.
 * - Removes <script>, event handlers, javascript: URIs, and unsafe attributes
 * - Demotes <h1> inside article body to <h2> (prevents duplicate H1)
 * - Removes empty paragraphs (<p></p>, <p><br></p>, <p>&nbsp;</p>)
 * - Adds unique anchor `id` attributes to <h2> and <h3> for TOC navigation
 * - Ensures inline images have safe URLs, lazy loading, and async decoding
 */
export function sanitizeArticleHtml(rawHtml: string): string {
  if (typeof rawHtml !== "string" || !rawHtml.trim()) return "";

  const cleaned = sanitizeHtml(rawHtml, {
    allowedTags: [
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "p",
      "br",
      "hr",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "del",
      "mark",
      "span",
      "div",
      "blockquote",
      "ul",
      "ol",
      "li",
      "a",
      "img",
      "figure",
      "figcaption",
      "table",
      "thead",
      "tbody",
      "tfoot",
      "tr",
      "th",
      "td",
      "pre",
      "code",
      "iframe",
    ],
    allowedAttributes: {
      a: ["href", "target", "rel", "title"],
      img: ["src", "alt", "title", "width", "height", "loading", "decoding"],
      h1: ["id"],
      h2: ["id", "style"],
      h3: ["id", "style"],
      h4: ["id", "style"],
      p: ["style"],
      span: ["style"],
      mark: ["data-color", "style"],
      td: ["colspan", "rowspan", "style"],
      th: ["colspan", "rowspan", "style"],
      code: ["class"],
      pre: ["class"],
      iframe: ["src", "title", "width", "height", "allow", "allowfullscreen", "frameborder"],
      div: ["class"],
    },
    allowedStyles: {
      "*": {
        color: [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
        "background-color": [/^#[0-9a-fA-F]{3,6}$/, /^rgb\(/, /^rgba\(/],
        "text-align": [/^(left|right|center|justify)$/],
      },
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: {
      img: ["http", "https"],
      iframe: ["https"],
    },
    allowProtocolRelative: false,
    allowedIframeHostnames: ALLOWED_IFRAME_HOSTS,
    transformTags: {
      // Prevent duplicate H1 inside article body
      h1: "h2",
      a: (tagName, attribs) => {
        const href = attribs.href || "";
        const isExternal = /^https?:\/\//i.test(href);
        return {
          tagName,
          attribs: {
            ...attribs,
            ...(isExternal
              ? { target: "_blank", rel: "noopener noreferrer nofollow" }
              : {}),
          },
        };
      },
      img: (tagName, attribs) => {
        if (!isSafeImageSrc(attribs.src || "")) {
          return { tagName: "span", attribs: {} };
        }
        return {
          tagName,
          attribs: {
            src: attribs.src,
            alt: sanitizePlainText(attribs.alt || "Article illustration"),
            ...(attribs.title ? { title: sanitizePlainText(attribs.title) } : {}),
            loading: "lazy",
            decoding: "async",
          },
        };
      },
    },
  });

  // Remove empty paragraphs like <p></p>, <p><br></p>, <p>   </p>, <p>&nbsp;</p>
  const withoutEmptyParagraphs = cleaned.replace(
    /<p(?:\s+[^>]*)?>\s*(?:<br\s*\/?>|&nbsp;|\u00A0|\s)*<\/p>/gi,
    ""
  );

  // Add deterministic unique anchor IDs to h2 and h3 headings for TOC
  const usedIds = new Map<string, number>();
  const withHeadingIds = withoutEmptyParagraphs.replace(
    /<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi,
    (_match, tag: string, attrs: string, inner: string) => {
      const text = sanitizePlainText(inner);
      if (!text) return "";
      const baseId = slugify(text);
      const count = usedIds.get(baseId) ?? 0;
      usedIds.set(baseId, count + 1);
      const uniqueId = count === 0 ? baseId : `${baseId}-${count + 1}`;
      const cleanAttrs = attrs.replace(/\s*id=["'][^"']*["']/gi, "");
      return `<${tag}${cleanAttrs} id="${uniqueId}">${inner}</${tag}>`;
    }
  );

  return withHeadingIds.trim();
}

/**
 * Extracts h2 and h3 headings from sanitized article HTML for Table of Contents.
 */
export function extractTocHeadings(sanitizedHtml: string): TocHeading[] {
  const headings: TocHeading[] = [];
  const regex = /<(h[23])[^>]*id=["']([^"']+)["'][^>]*>([\s\S]*?)<\/\1>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(sanitizedHtml)) !== null) {
    const level = match[1].toLowerCase() === "h2" ? 2 : 3;
    const id = match[2];
    const text = sanitizePlainText(match[3]);
    if (text) {
      headings.push({ id, text, level });
    }
  }
  return headings;
}

/**
 * Estimates reading time in minutes (~200 words per minute).
 */
export function estimateReadTime(html: string): number {
  const plain = sanitizePlainText(html);
  if (!plain) return 1;
  const words = plain.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

/**
 * Extracts a clean plain-text excerpt from HTML.
 */
export function extractPlainExcerpt(html: string, maxLength = 160): string {
  const plain = sanitizePlainText(html);
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trim()}…`;
}

/**
 * Extracts Cloudinary public IDs from a URL (e.g. coverImage or inline image).
 */
export function extractCloudinaryPublicId(url: string | null | undefined): string | null {
  if (!url || !url.includes("res.cloudinary.com")) return null;
  try {
    const parsed = new URL(url);
    const parts = parsed.pathname.split("/upload/");
    if (parts.length < 2) return null;
    // Strip optional version prefix v1234567890/ and file extension
    const afterUpload = parts[1].replace(/^v\d+\//, "");
    return afterUpload.replace(/\.[^/.]+$/, "");
  } catch {
    return null;
  }
}

/**
 * Extracts all Cloudinary public IDs referenced in HTML <img> tags.
 */
export function extractCloudinaryIdsFromHtml(html: string): string[] {
  const ids = new Set<string>();
  const imgRegex = /<img[^>]+src=["']([^"']+)["']/gi;
  let match: RegExpExecArray | null;
  while ((match = imgRegex.exec(html)) !== null) {
    const id = extractCloudinaryPublicId(match[1]);
    if (id) ids.add(id);
  }
  return Array.from(ids);
}
