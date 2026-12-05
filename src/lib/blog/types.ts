export type BlogStatus = "published" | "draft";

export type UserRole = "admin" | "seoadmin" | "user";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}

export interface TocHeading {
  id: string;
  text: string;
  level: 2 | 3;
}

export interface BlogArticle {
  id: string;
  title: string;
  slug: string;
  content: string;
  metaTitle: string;
  metaDesc: string;
  keywords: string[];
  category: string;
  publisher: string;
  author: string;
  authorImage?: string | null;
  coverImage?: string | null;
  ogTitle?: string | null;
  ogDesc?: string | null;
  ogImage?: string | null;
  canonicalUrl?: string | null;
  schema?: unknown[] | Record<string, unknown> | null;
  status: BlogStatus;
  readTime: number;
  views: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

/** Listing projection: omits heavy `content` field for performance. */
export type BlogListItem = Omit<BlogArticle, "content">;

export interface PaginatedBlogs {
  items: BlogListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasPrev: boolean;
  hasNext: boolean;
  categories: string[];
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data: T | null;
}

export interface BlogCreateInput {
  title: string;
  slug?: string;
  content: string;
  metaTitle?: string | null;
  metaDesc?: string | null;
  keywords?: string[] | string;
  category: string;
  publisher?: string | null;
  author?: string | null;
  coverImage?: string | null;
  ogTitle?: string | null;
  ogDesc?: string | null;
  ogImage?: string | null;
  canonicalUrl?: string | null;
  schema?: unknown;
  status?: BlogStatus;
  publishedAt?: string | null;
}

export type BlogUpdateInput = Partial<BlogCreateInput>;
