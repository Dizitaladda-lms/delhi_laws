import fs from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { BLOG_CONFIG } from "./config";
import {
  estimateReadTime,
  extractPlainExcerpt,
  sanitizeArticleHtml,
  sanitizePlainText,
  slugify,
} from "./sanitize";
import { SEED_BLOG_ARTICLES } from "./seed-data";
import type {
  BlogArticle,
  BlogCreateInput,
  BlogListItem,
  BlogStatus,
  BlogUpdateInput,
  PaginatedBlogs,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "blogs.json");

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const blogCache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = blogCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    blogCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  blogCache.set(key, {
    value,
    expiresAt: Date.now() + BLOG_CONFIG.blog.cacheTtlMs,
  });
}

export function invalidateBlogCache(): void {
  blogCache.clear();
}

// ---------------------------------------------------------------------------
// File-backed fallback store (used when DATABASE_URL is not configured/reachable)
// ---------------------------------------------------------------------------
let memoryFallbackArticles: BlogArticle[] | null = null;

function readFallbackArticles(): BlogArticle[] {
  if (memoryFallbackArticles) return memoryFallbackArticles;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      const parsed = JSON.parse(raw) as BlogArticle[];
      if (Array.isArray(parsed)) {
        memoryFallbackArticles = parsed;
        return memoryFallbackArticles;
      }
    }
  } catch {
    // Ignore FS read error and fall back to seed data
  }
  memoryFallbackArticles = SEED_BLOG_ARTICLES.map((a) => ({ ...a }));
  writeFallbackArticles(memoryFallbackArticles);
  return memoryFallbackArticles;
}

function writeFallbackArticles(articles: BlogArticle[]): void {
  memoryFallbackArticles = articles;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(articles, null, 2), "utf-8");
  } catch {
    // Read-only filesystem (e.g. serverless); keep in-memory copy
  }
}

export function resetFallbackStoreForTests(): void {
  memoryFallbackArticles = SEED_BLOG_ARTICLES.map((a) => ({ ...a }));
  invalidateBlogCache();
}

function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPrismaPostToArticle(row: any): BlogArticle {
  const status: BlogStatus =
    row.status === "published" || row.isPublished ? "published" : "draft";
  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    content: row.content,
    metaTitle: row.metaTitle || row.title,
    metaDesc: row.metaDesc || row.excerpt || "",
    keywords: Array.isArray(row.keywords) && row.keywords.length > 0 ? row.keywords : row.tags || [],
    category: row.category,
    publisher: row.publisher || BLOG_CONFIG.defaultPublisher,
    author: row.author || BLOG_CONFIG.defaultAuthor,
    authorImage: row.authorImage ?? null,
    coverImage: row.coverImage ?? row.featuredImage ?? null,
    ogTitle: row.ogTitle ?? null,
    ogDesc: row.ogDesc ?? null,
    ogImage: row.ogImage ?? null,
    canonicalUrl: row.canonicalUrl ?? null,
    schema: row.schema ?? null,
    status,
    readTime: row.readTime ?? estimateReadTime(row.content || ""),
    views: row.views ?? 0,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
    createdAt: new Date(row.createdAt).toISOString(),
    updatedAt: new Date(row.updatedAt).toISOString(),
  };
}

function toListItem(article: BlogArticle): BlogListItem {
  const { content: _omit, ...rest } = article;
  return rest;
}

function parseKeywords(input?: string[] | string): string[] {
  if (!input) return [];
  if (Array.isArray(input)) {
    return input.map((k) => sanitizePlainText(k)).filter(Boolean);
  }
  return input
    .split(",")
    .map((k) => sanitizePlainText(k))
    .filter(Boolean);
}

async function ensureUniqueSlug(desiredSlug: string, excludeId?: string): Promise<string> {
  const base = slugify(desiredSlug);
  let candidate = base;
  let counter = 2;

  if (isDatabaseConfigured()) {
    try {
      while (true) {
        const existing = await prisma.blogPost.findUnique({
          where: { slug: candidate },
          select: { id: true },
        });
        if (!existing || existing.id === excludeId) return candidate;
        candidate = `${base}-${counter}`;
        counter += 1;
      }
    } catch {
      // Fall through to fallback
    }
  }

  const articles = readFallbackArticles();
  while (articles.some((a) => a.slug === candidate && a.id !== excludeId)) {
    candidate = `${base}-${counter}`;
    counter += 1;
  }
  return candidate;
}

export interface ListBlogsOptions {
  page?: number;
  limit?: number;
  category?: string;
  status?: BlogStatus | "all";
  search?: string;
  sort?: "latest" | "oldest";
  includeDrafts?: boolean;
}

export async function listBlogs(options: ListBlogsOptions = {}): Promise<PaginatedBlogs> {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(options.limit) || BLOG_CONFIG.blog.postsPerPage));
  const includeDrafts = Boolean(options.includeDrafts);
  const effectiveStatus = includeDrafts ? options.status || "all" : "published";
  const sort = options.sort === "oldest" ? "oldest" : "latest";
  const category = options.category?.trim() || "";
  const search = options.search?.trim() || "";

  const cacheKey = `list:${page}:${limit}:${effectiveStatus}:${category}:${search}:${sort}`;
  const cached = getCached<PaginatedBlogs>(cacheKey);
  if (cached) return cached;

  if (isDatabaseConfigured()) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const where: any = {};
      if (effectiveStatus !== "all") {
        where.status = effectiveStatus;
      }
      if (category && category !== "All") {
        where.category = category;
      }
      if (search) {
        where.OR = [
          { title: { contains: search, mode: "insensitive" } },
          { metaDesc: { contains: search, mode: "insensitive" } },
          { slug: { contains: search, mode: "insensitive" } },
        ];
      }

      const [total, rows, catRows] = await Promise.all([
        prisma.blogPost.count({ where }),
        prisma.blogPost.findMany({
          where,
          select: {
            id: true,
            slug: true,
            title: true,
            excerpt: true,
            metaTitle: true,
            metaDesc: true,
            keywords: true,
            tags: true,
            category: true,
            publisher: true,
            author: true,
            authorImage: true,
            coverImage: true,
            featuredImage: true,
            ogTitle: true,
            ogDesc: true,
            ogImage: true,
            canonicalUrl: true,
            schema: true,
            status: true,
            isPublished: true,
            readTime: true,
            views: true,
            publishedAt: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: [{ publishedAt: sort === "oldest" ? "asc" : "desc" }, { createdAt: sort === "oldest" ? "asc" : "desc" }],
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.blogPost.findMany({
          where: includeDrafts ? {} : { status: "published" },
          select: { category: true },
          distinct: ["category"],
        }),
      ]);

      const items: BlogListItem[] = rows.map((row) =>
        toListItem(mapPrismaPostToArticle({ ...row, content: "" }))
      );
      const totalPages = Math.max(1, Math.ceil(total / limit));
      const result: PaginatedBlogs = {
        items,
        total,
        page,
        limit,
        totalPages,
        hasPrev: page > 1,
        hasNext: page < totalPages,
        categories: catRows.map((c) => c.category),
      };
      setCached(cacheKey, result);
      return result;
    } catch {
      // Fallback to local store
    }
  }

  let articles = readFallbackArticles();
  const categories = Array.from(
    new Set(
      articles
        .filter((a) => includeDrafts || a.status === "published")
        .map((a) => a.category)
    )
  );

  if (effectiveStatus !== "all") {
    articles = articles.filter((a) => a.status === effectiveStatus);
  }
  if (category && category !== "All") {
    articles = articles.filter((a) => a.category.toLowerCase() === category.toLowerCase());
  }
  if (search) {
    const q = search.toLowerCase();
    articles = articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.metaDesc.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q)
    );
  }

  articles = [...articles].sort((a, b) => {
    const da = new Date(a.publishedAt || a.createdAt).getTime();
    const db = new Date(b.publishedAt || b.createdAt).getTime();
    return sort === "oldest" ? da - db : db - da;
  });

  const total = articles.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paged = articles.slice((page - 1) * limit, page * limit).map(toListItem);

  const result: PaginatedBlogs = {
    items: paged,
    total,
    page,
    limit,
    totalPages,
    hasPrev: page > 1,
    hasNext: page < totalPages,
    categories,
  };
  setCached(cacheKey, result);
  return result;
}

export async function getBlogBySlug(
  slug: string,
  includeDrafts = false
): Promise<BlogArticle | null> {
  const cleanSlug = slugify(slug);
  const cacheKey = `slug:${cleanSlug}:${includeDrafts ? "admin" : "public"}`;
  const cached = getCached<BlogArticle | null>(cacheKey);
  if (cached !== null) return cached;

  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.blogPost.findUnique({ where: { slug: cleanSlug } });
      if (!row) return null;
      const article = mapPrismaPostToArticle(row);
      if (!includeDrafts && article.status !== "published") return null;
      setCached(cacheKey, article);
      return article;
    } catch {
      // Fallback
    }
  }

  const found = readFallbackArticles().find((a) => a.slug === cleanSlug);
  if (!found) return null;
  if (!includeDrafts && found.status !== "published") return null;
  setCached(cacheKey, found);
  return found;
}

export async function getBlogById(id: string): Promise<BlogArticle | null> {
  if (isDatabaseConfigured()) {
    try {
      const row = await prisma.blogPost.findUnique({ where: { id } });
      return row ? mapPrismaPostToArticle(row) : null;
    } catch {
      // Fallback
    }
  }

  return readFallbackArticles().find((a) => a.id === id) || null;
}

export async function createBlog(input: BlogCreateInput): Promise<BlogArticle> {
  const cleanTitle = sanitizePlainText(input.title);
  const cleanContent = sanitizeArticleHtml(input.content);
  const uniqueSlug = await ensureUniqueSlug(input.slug || cleanTitle);
  const status: BlogStatus = input.status === "published" ? "published" : "draft";
  const nowIso = new Date().toISOString();
  const publishedAt =
    status === "published"
      ? input.publishedAt && !Number.isNaN(Date.parse(input.publishedAt))
        ? new Date(input.publishedAt).toISOString()
        : nowIso
      : null;

  const metaDesc =
    sanitizePlainText(input.metaDesc) || extractPlainExcerpt(cleanContent, 158);
  const metaTitle = sanitizePlainText(input.metaTitle) || cleanTitle;
  const keywords = parseKeywords(input.keywords);
  const category = sanitizePlainText(input.category);
  const publisher = sanitizePlainText(input.publisher) || BLOG_CONFIG.defaultPublisher;
  const author = sanitizePlainText(input.author) || BLOG_CONFIG.defaultAuthor;
  const coverImage = input.coverImage ? sanitizePlainText(input.coverImage) : null;
  const readTime = estimateReadTime(cleanContent);

  if (isDatabaseConfigured()) {
    try {
      const created = await prisma.blogPost.create({
        data: {
          title: cleanTitle,
          slug: uniqueSlug,
          content: cleanContent,
          excerpt: metaDesc,
          metaTitle,
          metaDesc,
          keywords,
          tags: keywords,
          category,
          publisher,
          author,
          coverImage,
          featuredImage: coverImage,
          ogTitle: input.ogTitle ? sanitizePlainText(input.ogTitle) : null,
          ogDesc: input.ogDesc ? sanitizePlainText(input.ogDesc) : null,
          ogImage: input.ogImage ? sanitizePlainText(input.ogImage) : null,
          canonicalUrl: input.canonicalUrl ? sanitizePlainText(input.canonicalUrl) : null,
          schema: (input.schema as object) ?? undefined,
          status,
          isPublished: status === "published",
          readTime,
          publishedAt: publishedAt ? new Date(publishedAt) : null,
        },
      });
      invalidateBlogCache();
      return mapPrismaPostToArticle(created);
    } catch {
      // Fallback
    }
  }

  const articles = readFallbackArticles();
  const newArticle: BlogArticle = {
    id: `blog-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: cleanTitle,
    slug: uniqueSlug,
    content: cleanContent,
    metaTitle,
    metaDesc,
    keywords,
    category,
    publisher,
    author,
    coverImage,
    ogTitle: input.ogTitle ? sanitizePlainText(input.ogTitle) : null,
    ogDesc: input.ogDesc ? sanitizePlainText(input.ogDesc) : null,
    ogImage: input.ogImage ? sanitizePlainText(input.ogImage) : null,
    canonicalUrl: input.canonicalUrl ? sanitizePlainText(input.canonicalUrl) : null,
    schema: (input.schema as Record<string, unknown> | unknown[]) ?? null,
    status,
    readTime,
    views: 0,
    publishedAt,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  writeFallbackArticles([newArticle, ...articles]);
  invalidateBlogCache();
  return newArticle;
}

export async function updateBlog(
  id: string,
  input: BlogUpdateInput
): Promise<BlogArticle | null> {
  const existing = await getBlogById(id);
  if (!existing) return null;

  const cleanTitle =
    input.title !== undefined ? sanitizePlainText(input.title) : existing.title;
  const cleanContent =
    input.content !== undefined ? sanitizeArticleHtml(input.content) : existing.content;
  const nextSlug =
    input.slug !== undefined && input.slug.trim()
      ? await ensureUniqueSlug(input.slug, id)
      : existing.slug;
  const nextStatus: BlogStatus =
    input.status !== undefined
      ? input.status === "published"
        ? "published"
        : "draft"
      : existing.status;

  let nextPublishedAt = existing.publishedAt;
  if (nextStatus === "published") {
    if (input.publishedAt && !Number.isNaN(Date.parse(input.publishedAt))) {
      nextPublishedAt = new Date(input.publishedAt).toISOString();
    } else if (!nextPublishedAt) {
      nextPublishedAt = new Date().toISOString();
    }
  } else if (input.status === "draft") {
    nextPublishedAt = null;
  }

  const metaDesc =
    input.metaDesc !== undefined
      ? sanitizePlainText(input.metaDesc) || extractPlainExcerpt(cleanContent, 158)
      : existing.metaDesc;
  const metaTitle =
    input.metaTitle !== undefined
      ? sanitizePlainText(input.metaTitle) || cleanTitle
      : existing.metaTitle;
  const keywords =
    input.keywords !== undefined ? parseKeywords(input.keywords) : existing.keywords;
  const category =
    input.category !== undefined ? sanitizePlainText(input.category) : existing.category;
  const publisher =
    input.publisher !== undefined
      ? sanitizePlainText(input.publisher) || BLOG_CONFIG.defaultPublisher
      : existing.publisher;
  const author =
    input.author !== undefined
      ? sanitizePlainText(input.author) || BLOG_CONFIG.defaultAuthor
      : existing.author;
  const coverImage =
    input.coverImage !== undefined
      ? input.coverImage
        ? sanitizePlainText(input.coverImage)
        : null
      : existing.coverImage;
  const readTime = estimateReadTime(cleanContent);
  const nowIso = new Date().toISOString();

  if (isDatabaseConfigured()) {
    try {
      const updated = await prisma.blogPost.update({
        where: { id },
        data: {
          title: cleanTitle,
          slug: nextSlug,
          content: cleanContent,
          excerpt: metaDesc,
          metaTitle,
          metaDesc,
          keywords,
          tags: keywords,
          category,
          publisher,
          author,
          coverImage,
          featuredImage: coverImage,
          ogTitle:
            input.ogTitle !== undefined
              ? input.ogTitle
                ? sanitizePlainText(input.ogTitle)
                : null
              : existing.ogTitle,
          ogDesc:
            input.ogDesc !== undefined
              ? input.ogDesc
                ? sanitizePlainText(input.ogDesc)
                : null
              : existing.ogDesc,
          ogImage:
            input.ogImage !== undefined
              ? input.ogImage
                ? sanitizePlainText(input.ogImage)
                : null
              : existing.ogImage,
          canonicalUrl:
            input.canonicalUrl !== undefined
              ? input.canonicalUrl
                ? sanitizePlainText(input.canonicalUrl)
                : null
              : existing.canonicalUrl,
          schema:
            input.schema !== undefined
              ? ((input.schema as object) ?? undefined)
              : ((existing.schema as object) ?? undefined),
          status: nextStatus,
          isPublished: nextStatus === "published",
          readTime,
          publishedAt: nextPublishedAt ? new Date(nextPublishedAt) : null,
        },
      });
      invalidateBlogCache();
      return mapPrismaPostToArticle(updated);
    } catch {
      // Fallback
    }
  }

  const articles = readFallbackArticles();
  const updatedArticle: BlogArticle = {
    ...existing,
    title: cleanTitle,
    slug: nextSlug,
    content: cleanContent,
    metaTitle,
    metaDesc,
    keywords,
    category,
    publisher,
    author,
    coverImage,
    ogTitle:
      input.ogTitle !== undefined
        ? input.ogTitle
          ? sanitizePlainText(input.ogTitle)
          : null
        : existing.ogTitle,
    ogDesc:
      input.ogDesc !== undefined
        ? input.ogDesc
          ? sanitizePlainText(input.ogDesc)
          : null
        : existing.ogDesc,
    ogImage:
      input.ogImage !== undefined
        ? input.ogImage
          ? sanitizePlainText(input.ogImage)
          : null
        : existing.ogImage,
    canonicalUrl:
      input.canonicalUrl !== undefined
        ? input.canonicalUrl
          ? sanitizePlainText(input.canonicalUrl)
          : null
        : existing.canonicalUrl,
    schema:
      input.schema !== undefined
        ? (input.schema as Record<string, unknown> | unknown[] | null)
        : existing.schema,
    status: nextStatus,
    readTime,
    publishedAt: nextPublishedAt,
    updatedAt: nowIso,
  };

  writeFallbackArticles(articles.map((a) => (a.id === id ? updatedArticle : a)));
  invalidateBlogCache();
  return updatedArticle;
}

export async function deleteBlog(id: string): Promise<BlogArticle | null> {
  const existing = await getBlogById(id);
  if (!existing) return null;

  if (isDatabaseConfigured()) {
    try {
      await prisma.blogPost.delete({ where: { id } });
      invalidateBlogCache();
      return existing;
    } catch {
      // Fallback
    }
  }

  const articles = readFallbackArticles();
  writeFallbackArticles(articles.filter((a) => a.id !== id));
  invalidateBlogCache();
  return existing;
}

export async function getAllPublishedSlugsForSitemap(): Promise<
  Array<{ slug: string; updatedAt: string; publishedAt: string | null }>
> {
  const res = await listBlogs({ page: 1, limit: 500, includeDrafts: false, sort: "latest" });
  return res.items.map((item) => ({
    slug: item.slug,
    updatedAt: item.updatedAt,
    publishedAt: item.publishedAt,
  }));
}

export async function getAdjacentAndRelatedArticles(
  article: BlogArticle
): Promise<{
  previous: BlogListItem | null;
  next: BlogListItem | null;
  related: BlogListItem[];
}> {
  const all = await listBlogs({ page: 1, limit: 100, includeDrafts: false, sort: "latest" });
  const idx = all.items.findIndex((i) => i.slug === article.slug);
  const previous = idx >= 0 && idx + 1 < all.items.length ? all.items[idx + 1] : null;
  const next = idx > 0 ? all.items[idx - 1] : null;
  const related = all.items
    .filter((i) => i.slug !== article.slug && i.category === article.category)
    .slice(0, 3);
  if (related.length < 3) {
    for (const item of all.items) {
      if (item.slug !== article.slug && !related.some((r) => r.slug === item.slug)) {
        related.push(item);
        if (related.length >= 3) break;
      }
    }
  }
  return { previous, next, related };
}
