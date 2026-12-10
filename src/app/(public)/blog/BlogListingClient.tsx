"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  FileText,
  Search,
  User,
} from "lucide-react";
import type { PaginatedBlogs } from "@/lib/blog/types";

interface BlogListingClientProps {
  initialData: PaginatedBlogs;
  initialCategory?: string;
  initialPage?: number;
  initialError?: string | null;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Recent";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "Recent";
  }
}

export default function BlogListingClient({
  initialData,
  initialCategory = "All",
  initialPage = 1,
  initialError = null,
}: BlogListingClientProps) {
  const [data, setData] = useState<PaginatedBlogs>(initialData);
  const [page, setPage] = useState<number>(initialPage);
  const [category, setCategory] = useState<string>(initialCategory || "All");
  const [searchInput, setSearchInput] = useState<string>("");
  const [activeSearch, setActiveSearch] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(initialError);

  const fetchBlogs = useCallback(
    async (targetPage: number, targetCategory: string, targetSearch: string) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: "9",
        });
        if (targetCategory && targetCategory !== "All") {
          params.set("category", targetCategory);
        }
        if (targetSearch.trim()) {
          params.set("search", targetSearch.trim());
        }

        const res = await fetch(`/api/blogs/all?${params.toString()}`);
        const json = await res.json();
        if (!res.ok || !json.success || !json.data) {
          throw new Error(json.message || "Failed to load blog articles.");
        }
        setData(json.data as PaginatedBlogs);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Something went wrong while loading articles."
        );
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    // Only fetch client-side when user changes filters/page away from initial SSR state
    if (
      page === initialPage &&
      category === (initialCategory || "All") &&
      activeSearch === ""
    ) {
      return;
    }
    fetchBlogs(page, category, activeSearch);
  }, [page, category, activeSearch, initialPage, initialCategory, fetchBlogs]);

  const handleCategoryChange = (nextCategory: string) => {
    setCategory(nextCategory);
    setPage(1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setActiveSearch(searchInput);
  };

  const categoryOptions = ["All", ...data.categories];

  return (
    <section className="blog-theme section-padding bg-[#F5F1E8]">
      <div className="container-custom">
        {/* Deep Navy Header Banner (60% #142B45) */}
        <div className="rounded-xl bg-[#142B45] text-[#F5F1E8] p-6 sm:p-10 mb-8 border border-[#263B50]">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#D8D0C2] mb-2">
            Knowledge Hub &amp; Editorial
          </p>
          <h1 className="!text-[#F5F1E8] font-semibold mb-3">Our Latest Blogs</h1>
          <p className="text-[#D8D0C2] max-w-2xl !mb-0">
            In-depth CLAT &amp; AILET preparation strategies, legal reasoning frameworks,
            and curated current affairs analysis.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 mb-8 border-b border-[var(--color-border)]">
          <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Blog categories">
            {categoryOptions.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleCategoryChange(cat)}
                  className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#142B45] text-[#F5F1E8] border-[#142B45]"
                      : "bg-white text-[#142B45] border-[#D8D0C2] hover:border-[#263B50]"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full lg:w-80">
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search articles..."
                aria-label="Search blog articles"
                className="!pl-9 !py-2"
              />
            </div>
            <button type="submit" className="btn btn-primary !min-h-[40px] !px-4">
              Search
            </button>
          </form>
        </div>

        {/* Summary count */}
        <div className="flex items-center justify-between mb-6 text-sm text-[var(--color-muted)]">
          <span>
            Showing{" "}
            <strong className="text-[var(--color-primary)]">{data.items.length}</strong>{" "}
            of <strong className="text-[var(--color-primary)]">{data.total}</strong>{" "}
            articles
          </span>
          <span>
            Page <strong className="text-[var(--color-primary)]">{data.page}</strong> of{" "}
            <strong className="text-[var(--color-primary)]">{data.totalPages}</strong>
          </span>
        </div>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="border border-red-200 bg-red-50 text-red-900 rounded-lg p-6 text-center my-8"
          >
            <AlertCircle className="w-8 h-8 mx-auto mb-2 text-red-600" />
            <h2 className="text-lg font-semibold mb-1">Unable to load articles</h2>
            <p className="text-sm text-red-700 mb-4">{error}</p>
            <button
              type="button"
              onClick={() => fetchBlogs(page, category, activeSearch)}
              className="btn btn-primary"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Loading Skeleton */}
        {loading && (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
            aria-busy="true"
            aria-label="Loading blog articles"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="border border-[var(--color-border)] rounded-lg overflow-hidden bg-[var(--color-paper)] animate-pulse"
              >
                <div className="h-48 bg-[var(--color-surface)]" />
                <div className="p-5 space-y-3">
                  <div className="h-4 w-24 bg-[var(--color-surface)] rounded" />
                  <div className="h-6 w-full bg-[var(--color-surface)] rounded" />
                  <div className="h-4 w-5/6 bg-[var(--color-surface)] rounded" />
                  <div className="h-9 w-28 bg-[var(--color-surface)] rounded mt-4" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && data.items.length === 0 && (
          <div className="border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg p-12 text-center my-6">
            <FileText className="w-10 h-10 mx-auto mb-3 text-[var(--color-muted)]" />
            <h2 className="text-xl font-semibold text-[var(--color-primary)] mb-2">
              No articles found
            </h2>
            <p className="text-sm text-[var(--color-muted)] max-w-md mx-auto mb-5">
              {activeSearch || category !== "All"
                ? "Try clearing your search or selecting another category."
                : "New articles are on the way. Check back soon!"}
            </p>
            {(activeSearch || category !== "All") && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setActiveSearch("");
                  setCategory("All");
                  setPage(1);
                }}
                className="btn btn-secondary"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}

        {/* 3-col Desktop / 2-col Tablet / 1-col Mobile Card Grid */}
        {!loading && !error && data.items.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.items.map((post) => (
              <article
                key={post.id}
                className="group flex flex-col border border-[#D8D0C2] rounded-lg overflow-hidden bg-white card-hover"
              >
                {/* Full-bleed featured image + category badge */}
                <Link
                  href={`/blog/${post.slug}`}
                  className="relative block h-52 w-full bg-[var(--color-surface)] overflow-hidden"
                >
                  {post.coverImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-[var(--color-surface)] text-[var(--color-muted)]">
                      <FileText className="w-10 h-10 opacity-40" />
                    </div>
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--color-primary)] text-white shadow-sm">
                    {post.category}
                  </span>
                </Link>

                {/* Card Body */}
                <div className="flex flex-col flex-1 p-5">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--color-muted)] mb-2.5">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" aria-hidden="true" />
                      {post.publisher || post.author}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                      <time dateTime={post.publishedAt || post.createdAt}>
                        {formatDate(post.publishedAt || post.createdAt)}
                      </time>
                    </span>
                  </div>

                  <h2 className="!text-lg font-semibold text-[var(--color-primary)] mb-2 line-clamp-2">
                    <Link
                      href={`/blog/${post.slug}`}
                      className="hover:underline underline-offset-4"
                    >
                      {post.title}
                    </Link>
                  </h2>

                  <p className="text-sm text-[var(--color-muted)] line-clamp-3 mb-5 flex-1">
                    {post.metaDesc}
                  </p>

                  <div className="pt-3 border-t border-[var(--color-border)] flex items-center justify-between">
                    <span className="text-xs text-[var(--color-muted)]">
                      {post.readTime} min read
                    </span>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary)] hover:gap-2.5 transition-all"
                    >
                      Read More
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && data.totalPages > 1 && (
          <nav
            aria-label="Blog pagination"
            className="mt-12 pt-6 border-t border-[var(--color-border)] flex flex-col sm:flex-row items-center justify-between gap-4"
          >
            <p className="text-sm text-[var(--color-muted)]">
              Page {data.page} of {data.totalPages} ({data.total} total articles)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!data.hasPrev}
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="btn btn-secondary !min-h-[40px] !px-4 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                Previous
              </button>

              {Array.from({ length: data.totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                const isCurrent = pageNum === data.page;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    aria-current={isCurrent ? "page" : undefined}
                    onClick={() => {
                      setPage(pageNum);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className={`w-10 h-10 rounded-md text-sm font-semibold border transition-colors ${
                      isCurrent
                        ? "bg-[var(--color-primary)] text-white border-[var(--color-primary)]"
                        : "bg-[var(--color-paper)] text-[var(--color-ink)] border-[var(--color-border)] hover:border-[var(--color-primary)]"
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={!data.hasNext}
                onClick={() => {
                  setPage((p) => Math.min(data.totalPages, p + 1));
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="btn btn-secondary !min-h-[40px] !px-4 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </nav>
        )}
      </div>
    </section>
  );
}
