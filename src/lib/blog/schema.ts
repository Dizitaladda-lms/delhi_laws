import { BLOG_CONFIG } from "./config";
import { sanitizePlainText } from "./sanitize";
import type { BlogArticle } from "./types";

export interface SchemaValidationResult {
  valid: boolean;
  normalized: Record<string, unknown> | Record<string, unknown>[] | null;
  error?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeJsonStrings(value: unknown): unknown {
  if (typeof value === "string") {
    // Prevent </script> breakout inside JSON-LD script tags
    return value.replace(/<\/script/gi, "<\\/script").trim();
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeJsonStrings);
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      out[k] = sanitizeJsonStrings(v);
    }
    return out;
  }
  return value;
}

function validateSingleSchemaNode(node: unknown, indexLabel?: string): string | null {
  if (!isPlainObject(node)) {
    return `${indexLabel ?? "Schema"} must be a JSON object.`;
  }
  const typeVal = node["@type"];
  if (!typeVal || (typeof typeVal !== "string" && !Array.isArray(typeVal))) {
    return `${indexLabel ?? "Schema"} must include a valid "@type" property (e.g. "BlogPosting", "FAQPage", "HowTo").`;
  }
  return null;
}

/**
 * Strips optional <script type="application/ld+json">...</script> wrapper(s)
 * when an editor pastes a full HTML snippet from a schema generator.
 */
function unwrapScriptTags(raw: string): string {
  const scriptBlockRegex =
    /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  const matches = Array.from(raw.matchAll(scriptBlockRegex));
  if (matches.length === 0) return raw;
  if (matches.length === 1) return matches[0][1].trim();
  const innerParts = matches.map((m) => m[1].trim()).filter(Boolean);
  return `[${innerParts.join(",")}]`;
}

/**
 * Validates and normalizes JSON-LD schema input (string, object, or array).
 */
export function validateAndNormalizeSchema(input: unknown): SchemaValidationResult {
  if (input === undefined || input === null || input === "") {
    return { valid: true, normalized: null };
  }

  let parsed: unknown = input;
  if (typeof input === "string") {
    const trimmed = unwrapScriptTags(input.trim());
    if (!trimmed) return { valid: true, normalized: null };
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      return {
        valid: false,
        normalized: null,
        error: `Invalid JSON-LD syntax: ${err instanceof Error ? err.message : "Unable to parse JSON"}`,
      };
    }
  }

  if (Array.isArray(parsed)) {
    if (parsed.length === 0) return { valid: true, normalized: null };
    for (let i = 0; i < parsed.length; i += 1) {
      const err = validateSingleSchemaNode(parsed[i], `Schema item #${i + 1}`);
      if (err) return { valid: false, normalized: null, error: err };
    }
    const normalizedArr = parsed.map((item) => {
      const clean = sanitizeJsonStrings(item) as Record<string, unknown>;
      if (!clean["@context"]) clean["@context"] = "https://schema.org";
      return clean;
    });
    return { valid: true, normalized: normalizedArr };
  }

  const singleErr = validateSingleSchemaNode(parsed);
  if (singleErr) {
    return { valid: false, normalized: null, error: singleErr };
  }

  const normalizedObj = sanitizeJsonStrings(parsed) as Record<string, unknown>;
  if (!normalizedObj["@context"]) {
    normalizedObj["@context"] = "https://schema.org";
  }
  return { valid: true, normalized: normalizedObj };
}

/**
 * Escapes JSON-LD safely for embedding inside <script type="application/ld+json">.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildOrganizationJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: BLOG_CONFIG.brandName,
    url: BLOG_CONFIG.siteUrl,
    logo: `${BLOG_CONFIG.siteUrl}${BLOG_CONFIG.logo}`,
    sameAs: [BLOG_CONFIG.socialLinks.instagram],
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; url: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: sanitizePlainText(item.name),
      item: item.url,
    })),
  };
}

export function buildBlogListingJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: `${BLOG_CONFIG.brandName} Blog`,
    description: BLOG_CONFIG.defaultMeta.description,
    url: `${BLOG_CONFIG.siteUrl}/blog`,
    publisher: {
      "@type": "Organization",
      name: BLOG_CONFIG.defaultPublisher,
      logo: {
        "@type": "ImageObject",
        url: `${BLOG_CONFIG.siteUrl}${BLOG_CONFIG.logo}`,
      },
    },
  };
}

export function buildArticleJsonLd(article: BlogArticle) {
  const articleUrl = article.canonicalUrl || `${BLOG_CONFIG.siteUrl}/blog/${article.slug}`;
  const imageUrl = article.coverImage || article.ogImage || `${BLOG_CONFIG.siteUrl}${BLOG_CONFIG.logo}`;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.metaTitle || article.title,
    description: article.metaDesc,
    image: imageUrl.startsWith("http") ? imageUrl : `${BLOG_CONFIG.siteUrl}${imageUrl}`,
    datePublished: article.publishedAt || article.createdAt,
    dateModified: article.updatedAt,
    author: {
      "@type": "Person",
      name: article.author || BLOG_CONFIG.defaultAuthor,
    },
    publisher: {
      "@type": "Organization",
      name: article.publisher || BLOG_CONFIG.defaultPublisher,
      logo: {
        "@type": "ImageObject",
        url: `${BLOG_CONFIG.siteUrl}${BLOG_CONFIG.logo}`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": articleUrl,
    },
    articleSection: article.category,
    keywords: article.keywords.join(", "),
  };
}

export function getSchemaTemplates(ctx?: {
  title?: string;
  description?: string;
  slug?: string;
  author?: string;
  publisher?: string;
  coverImage?: string;
}) {
  const url = `${BLOG_CONFIG.siteUrl}/blog/${ctx?.slug || "article-slug"}`;
  const title = ctx?.title || "Article Title";
  const description = ctx?.description || "Concise SEO summary of the article.";
  const author = ctx?.author || BLOG_CONFIG.defaultAuthor;
  const publisher = ctx?.publisher || BLOG_CONFIG.defaultPublisher;

  return {
    article: {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: title,
      description,
      image: ctx?.coverImage || `${BLOG_CONFIG.siteUrl}${BLOG_CONFIG.logo}`,
      author: { "@type": "Person", name: author },
      publisher: { "@type": "Organization", name: publisher },
      datePublished: new Date().toISOString(),
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
    },
    faq: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How should I start preparing for CLAT?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Start with daily newspaper reading, legal reasoning fundamentals, and weekly timed mock tests.",
          },
        },
        {
          "@type": "Question",
          name: "How many mock tests are ideal before the exam?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Aim for 40 to 60 full-length mock tests with thorough post-mock error analysis.",
          },
        },
      ],
    },
    howto: {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: title,
      description,
      step: [
        {
          "@type": "HowToStep",
          name: "Build core reading speed",
          text: "Read editorials and legal passages for 45 minutes daily.",
        },
        {
          "@type": "HowToStep",
          name: "Practice sectional sets",
          text: "Solve 2-3 timed passages in Legal and Logical Reasoning every day.",
        },
      ],
    },
  };
}
