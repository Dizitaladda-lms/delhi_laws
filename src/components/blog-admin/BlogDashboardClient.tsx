"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit,
  ExternalLink,
  FilePlus2,
  FileText,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { BLOG_CONFIG } from "@/lib/blog/config";
import type { BlogListItem, PaginatedBlogs } from "@/lib/blog/types";

interface BlogDashboardClientProps {
  initialData: PaginatedBlogs;
  basePath?: string;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

export default function BlogDashboardClient({
  initialData,
  basePath = "/admin/blogs",
}: BlogDashboardClientProps) {
  const [data, setData] = useState<PaginatedBlogs>(initialData);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "draft">("all");
  const [sort, setSort] = useState<"latest" | "oldest">("latest");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "10",
        status: statusFilter,
        sort,
      });
      if (category !== "All") params.set("category", category);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/blogs/all?${params.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "Failed to fetch dashboard articles.");
      }
      setData(json.data as PaginatedBlogs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load dashboard articles."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, sort, category, search]);

  useEffect(() => {
    loadArticles();
  }, [loadArticles]);

  const handleToggleStatus = async (item: BlogListItem) => {
    const nextStatus = item.status === "published" ? "draft" : "published";
    try {
      const res = await fetch(`/api/blogs/${item.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update status.");
      }
      toast.success(
        nextStatus === "published" ? "Article published." : "Moved to draft."
      );
      loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed.");
    }
  };

  const handleDuplicate = async (item: BlogListItem) => {
    try {
      const detailRes = await fetch(`/api/blogs/id/${item.id}`);
      const detailJson = await detailRes.json();
      if (!detailRes.ok || !detailJson.success) {
        throw new Error("Could not load article details.");
      }
      const orig = detailJson.data.article;
      const res = await fetch("/api/blogs/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${orig.title} (Copy)`,
          slug: `${orig.slug}-copy`,
          content: orig.content,
          category: orig.category,
          metaTitle: orig.metaTitle,
          metaDesc: orig.metaDesc,
          keywords: orig.keywords,
          author: orig.author,
          publisher: orig.publisher,
          coverImage: orig.coverImage,
          schema: orig.schema,
          status: "draft",
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Duplicate failed.");
      }
      toast.success("Article duplicated as draft.");
      loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Duplicate failed.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/blogs/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Delete failed.");
      }
      toast.success("Article deleted.");
      setDeleteTarget(null);
      loadArticles();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="heading-display !text-2xl sm:!text-3xl">Blog Dashboard</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">
            Manage articles, SEO metadata, JSON-LD schemas, and sitemap publishing ({data.total} total).
          </p>
        </div>
        <Link href={`${basePath}/create`} className="btn btn-primary !min-h-[42px]">
          <FilePlus2 className="w-4 h-4" />
          Create Article
        </Link>
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search title or slug..."
            className="!pl-9"
          />
        </div>

        <select
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setPage(1);
          }}
        >
          <option value="All">All Categories</option>
          {BLOG_CONFIG.blog.categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "all" | "published" | "draft");
            setPage(1);
          }}
        >
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as "latest" | "oldest")}
        >
          <option value="latest">Sort: Latest First</option>
          <option value="oldest">Sort: Oldest First</option>
        </select>
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-900 flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-red-600" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      {/* Table */}
      <div className="card !p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--color-border)] bg-[var(--color-surface)] text-xs uppercase tracking-wider text-[var(--color-muted)]">
                <th className="py-3.5 px-4">Cover</th>
                <th className="py-3.5 px-4">Title</th>
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Slug</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Publish Date</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border)] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--color-muted)]">
                    Loading articles...
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--color-muted)]">
                    No articles match your filters.
                  </td>
                </tr>
              ) : (
                data.items.map((item) => (
                  <tr key={item.id} className="hover:bg-[var(--color-surface)]/50">
                    <td className="py-3 px-4">
                      {item.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.coverImage}
                          alt={item.title}
                          className="w-14 h-10 object-cover rounded border border-[var(--color-border)]"
                        />
                      ) : (
                        <div className="w-14 h-10 rounded border border-[var(--color-border)] bg-[var(--color-surface)] flex items-center justify-center text-[var(--color-muted)]">
                          <FileText className="w-4 h-4" />
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <p className="font-semibold text-[var(--color-primary)] line-clamp-1">
                        {item.title}
                      </p>
                      <p className="text-xs text-[var(--color-muted)]">
                        {item.author} • {item.readTime} min read
                      </p>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                      {item.category}
                    </td>
                    <td className="py-3 px-4 max-w-[180px] truncate text-xs text-[var(--color-muted)] font-mono">
                      /{item.slug}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(item)}
                        title="Click to toggle Published/Draft"
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold uppercase ${
                          item.status === "published"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {item.status}
                      </button>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-[var(--color-muted)]">
                      {formatDate(item.publishedAt || item.createdAt)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`${basePath}/edit/${item.id}`}
                          className="p-2 rounded border border-[var(--color-border)] hover:border-[var(--color-primary)] text-[var(--color-ink)]"
                          title="Edit"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </Link>
                        <Link
                          href={`/blog/${item.slug}`}
                          target="_blank"
                          className="p-2 rounded border border-[var(--color-border)] hover:border-[var(--color-primary)] text-[var(--color-ink)]"
                          title={item.status === "published" ? "View Live" : "Preview Draft"}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(item)}
                          className="p-2 rounded border border-[var(--color-border)] hover:border-[var(--color-primary)] text-[var(--color-ink)]"
                          title="Duplicate"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 rounded border border-red-200 hover:bg-red-50 text-red-700"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data.totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
            <span className="text-[var(--color-muted)]">
              Page {data.page} of {data.totalPages} ({data.total} articles)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!data.hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn btn-secondary !min-h-[34px] !px-3 !text-xs disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={!data.hasNext}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="btn btn-secondary !min-h-[34px] !px-3 !text-xs disabled:opacity-40"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div className="bg-[var(--color-paper)] border border-[var(--color-border)] rounded-lg max-w-md w-full p-6 shadow-xl">
            <h2 className="!text-lg font-semibold text-[var(--color-primary)] mb-2">
              Delete Article?
            </h2>
            <p className="text-sm text-[var(--color-muted)] mb-5">
              Are you sure you want to permanently delete{" "}
              <strong className="text-[var(--color-ink)]">{deleteTarget.title}</strong>?
              This will also clean up its uploaded cover image and update the sitemap.
            </p>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="btn btn-secondary !min-h-[38px] !px-4"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="btn !min-h-[38px] !px-4 bg-red-600 text-white hover:bg-red-700"
              >
                {deleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
