"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { getSchemaTemplates, validateAndNormalizeSchema } from "@/lib/blog/schema";
import { slugify } from "@/lib/blog/sanitize";
import type { BlogArticle, BlogStatus } from "@/lib/blog/types";
import { validateImageFile } from "@/lib/blog/validation";
import RichTextEditor from "./RichTextEditor";

interface ArticleEditorFormProps {
  mode: "create" | "edit";
  initialArticle?: BlogArticle;
  basePath?: string;
}

export default function ArticleEditorForm({
  mode,
  initialArticle,
  basePath = "/admin/blogs",
}: ArticleEditorFormProps) {
  const router = useRouter();

  // A. Article Essentials
  const [title, setTitle] = useState(initialArticle?.title || "");
  const [slug, setSlug] = useState(initialArticle?.slug || "");
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(
    Boolean(initialArticle?.slug)
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  // B. Rich Article Editor
  const [content, setContent] = useState(initialArticle?.content || "");

  // C. SEO Metadata
  const [metaTitle, setMetaTitle] = useState(initialArticle?.metaTitle || "");
  const [keywords, setKeywords] = useState(
    initialArticle?.keywords?.join(", ") || ""
  );
  const [category, setCategory] = useState(
    initialArticle?.category || BLOG_CONFIG.blog.categories[0]
  );
  const [author, setAuthor] = useState(
    initialArticle?.author || BLOG_CONFIG.defaultAuthor
  );
  const [publisher, setPublisher] = useState(
    initialArticle?.publisher || BLOG_CONFIG.defaultPublisher
  );
  const [metaDesc, setMetaDesc] = useState(initialArticle?.metaDesc || "");
  const [ogTitle, setOgTitle] = useState(initialArticle?.ogTitle || "");
  const [ogDesc, setOgDesc] = useState(initialArticle?.ogDesc || "");
  const [ogImage, setOgImage] = useState(initialArticle?.ogImage || "");
  const [canonicalUrl, setCanonicalUrl] = useState(
    initialArticle?.canonicalUrl || ""
  );

  // D. JSON-LD Schema
  const [schemaText, setSchemaText] = useState(
    initialArticle?.schema
      ? JSON.stringify(initialArticle.schema, null, 2)
      : ""
  );

  // E. Featured Image
  const [coverImageUrl, setCoverImageUrl] = useState(
    initialArticle?.coverImage || ""
  );
  const [coverImageFile, setCoverImageFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string>(
    initialArticle?.coverImage || ""
  );
  const [imageError, setImageError] = useState<string | null>(null);

  // F. Publishing Options
  const [status, setStatus] = useState<BlogStatus>(
    initialArticle?.status || "draft"
  );
  const [publishedAt, setPublishedAt] = useState(
    initialArticle?.publishedAt
      ? initialArticle.publishedAt.slice(0, 16)
      : ""
  );

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    message: string;
    liveUrl: string;
    sitemapUrl: string;
    slug: string;
  } | null>(null);

  const effectiveSlug = useMemo(
    () => slugify(slug || title || "article-title"),
    [slug, title]
  );

  const livePath = `/blog/${effectiveSlug}`;
  const fullPreviewUrl = `${BLOG_CONFIG.siteUrl}${livePath}`;

  const schemaValidation = useMemo(
    () => validateAndNormalizeSchema(schemaText),
    [schemaText]
  );

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManuallyEdited) {
      setSlug(slugify(val));
    }
  };

  const handleSlugChange = (val: string) => {
    setSlugManuallyEdited(true);
    setSlug(val.toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/--+/g, "-"));
  };

  const handleCopyPreviewUrl = async () => {
    try {
      await navigator.clipboard.writeText(fullPreviewUrl);
      setCopiedUrl(true);
      toast.success("Article URL copied!");
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error("Could not copy URL.");
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImageError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const check = validateImageFile({
      type: file.type,
      size: file.size,
      name: file.name,
    });
    if (!check.valid) {
      setImageError(check.error || "Invalid image file.");
      e.target.value = "";
      return;
    }

    setCoverImageFile(file);
    const objectUrl = URL.createObjectURL(file);
    setCoverPreviewUrl(objectUrl);
  };

  const handleRemoveCoverImage = () => {
    setCoverImageFile(null);
    setCoverImageUrl("");
    setCoverPreviewUrl("");
    setImageError(null);
  };

  const insertSchemaTemplate = (type: "article" | "faq" | "howto") => {
    const templates = getSchemaTemplates({
      title: title || "Article Title",
      description: metaDesc || "SEO summary of the article",
      slug: effectiveSlug,
      author,
      publisher,
      coverImage: coverPreviewUrl || undefined,
    });
    const templateObj = templates[type];

    // If user already has valid JSON array/object, append or replace cleanly
    if (schemaText.trim()) {
      try {
        const existing = JSON.parse(schemaText);
        const nextArr = Array.isArray(existing)
          ? [...existing, templateObj]
          : [existing, templateObj];
        setSchemaText(JSON.stringify(nextArr, null, 2));
        toast.success(`Appended ${type.toUpperCase()} schema.`);
        return;
      } catch {
        // Fall through to replace
      }
    }
    setSchemaText(JSON.stringify(templateObj, null, 2));
    toast.success(`Inserted ${type.toUpperCase()} schema template.`);
  };

  const handleSubmit = async (targetStatus: BlogStatus) => {
    setFormError(null);
    setSuccessInfo(null);

    if (title.trim().length < 3) {
      setFormError("Article Title is required (at least 3 characters).");
      return;
    }
    const plainContent = content.replace(/<[^>]+>/g, "").trim();
    if (plainContent.length < 15) {
      setFormError("Article content is required.");
      return;
    }
    if (!category.trim()) {
      setFormError("Category is required.");
      return;
    }
    if (!schemaValidation.valid) {
      setFormError(schemaValidation.error || "Please fix the JSON-LD schema errors.");
      return;
    }
    if (imageError) {
      setFormError(imageError);
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("slug", effectiveSlug);
      formData.append("content", content);
      formData.append("category", category.trim());
      formData.append("metaTitle", (metaTitle || title).trim());
      formData.append("metaDesc", metaDesc.trim());
      formData.append("keywords", keywords);
      formData.append("author", author.trim());
      formData.append("publisher", publisher.trim());
      formData.append("ogTitle", ogTitle.trim());
      formData.append("ogDesc", ogDesc.trim());
      formData.append("ogImage", ogImage.trim());
      formData.append("canonicalUrl", canonicalUrl.trim());
      formData.append("status", targetStatus);
      if (publishedAt) {
        formData.append("publishedAt", new Date(publishedAt).toISOString());
      }
      if (schemaText.trim()) {
        formData.append("schema", schemaText.trim());
      }

      if (coverImageFile) {
        formData.append("coverImageFile", coverImageFile);
      } else {
        formData.append("coverImage", coverImageUrl.trim());
      }

      const endpoint =
        mode === "create"
          ? "/api/blogs/create"
          : `/api/blogs/${initialArticle!.id}`;
      const method = mode === "create" ? "POST" : "PUT";

      const res = await fetch(endpoint, { method, body: formData });
      const json = await res.json();

      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save article.");
      }

      setStatus(targetStatus);
      const savedArticle = json.data.article as BlogArticle;
      setSlug(savedArticle.slug);
      setCoverImageUrl(savedArticle.coverImage || "");
      setCoverPreviewUrl(savedArticle.coverImage || "");
      setCoverImageFile(null);

      setSuccessInfo({
        message: json.message,
        liveUrl: json.data.liveUrl,
        sitemapUrl: json.data.sitemapUrl,
        slug: savedArticle.slug,
      });
      toast.success(json.message);

      if (mode === "create") {
        router.push(`${basePath}/edit/${savedArticle.id}`);
      } else {
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to save article.";
      setFormError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href={basePath}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-muted)] hover:text-[var(--color-primary)] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Blog Dashboard
          </Link>
          <h1 className="heading-display !text-2xl sm:!text-3xl">
            {mode === "create" ? "Create New Article" : "Edit Article"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("draft")}
            className="btn btn-secondary !min-h-[42px] !px-4"
          >
            <Save className="w-4 h-4" />
            Save as Draft
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit("published")}
            className="btn btn-primary !min-h-[42px] !px-5"
          >
            <Send className="w-4 h-4" />
            {submitting
              ? "Saving..."
              : status === "published" && mode === "edit"
                ? "Update & Publish"
                : "Publish Article"}
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {formError && (
        <div
          role="alert"
          className="p-4 rounded-lg border border-red-200 bg-red-50 text-red-900 flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">{formError}</div>
        </div>
      )}

      {/* Success Banner */}
      {successInfo && (
        <div className="p-4 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 flex-shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-semibold">{successInfo.message}</p>
              <p className="text-xs text-emerald-800 mt-0.5">
                Sitemap synced • Cache invalidated
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href={`/blog/${successInfo.slug}`}
              target="_blank"
              className="btn btn-secondary !min-h-[36px] !px-3 !text-xs bg-white"
            >
              View Article
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="btn btn-secondary !min-h-[36px] !px-3 !text-xs bg-white"
            >
              Sitemap
            </a>
          </div>
        </div>
      )}

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* A. Article Essentials */}
          <section className="card space-y-4">
            <h2 className="!text-base font-semibold border-b border-[var(--color-border)] pb-3">
              A. Article Essentials
            </h2>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Article Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. CLAT 2027 Complete Preparation Roadmap"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                URL Slug *
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                placeholder="clat-2027-complete-preparation-roadmap"
              />
              <div className="mt-2 p-2.5 rounded bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[var(--color-muted)] truncate">
                  Live URL:{" "}
                  <strong className="text-[var(--color-primary)]">{livePath}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleCopyPreviewUrl}
                  className="inline-flex items-center gap-1 font-semibold text-[var(--color-primary)] hover:underline"
                >
                  {copiedUrl ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" /> Copy URL
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-[var(--color-muted)] mt-1.5">
                Duplicate slugs are automatically suffixed (e.g. <code>-2</code>).
                Publishing automatically updates <code>/sitemap.xml</code>.
              </p>
            </div>
          </section>

          {/* B. Rich Article Editor */}
          <section className="card space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
              <h2 className="!text-base font-semibold">B. Rich Article Editor *</h2>
              <span className="text-xs text-[var(--color-muted)]">
                Supports paste-to-upload images, tables &amp; code
              </span>
            </div>
            <RichTextEditor value={content} onChange={setContent} />
          </section>

          {/* C. SEO Metadata */}
          <section className="card space-y-4">
            <h2 className="!text-base font-semibold border-b border-[var(--color-border)] pb-3">
              C. SEO &amp; Open Graph Metadata
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  Meta Title
                </label>
                <input
                  type="text"
                  value={metaTitle}
                  onChange={(e) => setMetaTitle(e.target.value)}
                  placeholder="Defaults to article title"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  Focus Keywords (comma separated)
                </label>
                <input
                  type="text"
                  value={keywords}
                  onChange={(e) => setKeywords(e.target.value)}
                  placeholder="CLAT 2027, legal reasoning, NLU"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Meta Description
              </label>
              <textarea
                rows={3}
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
                placeholder="Concise 140–160 character SEO summary..."
              />
              <p className="text-xs text-[var(--color-muted)] mt-1">
                {metaDesc.length} / 160 recommended characters
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  Canonical URL (optional)
                </label>
                <input
                  type="url"
                  value={canonicalUrl}
                  onChange={(e) => setCanonicalUrl(e.target.value)}
                  placeholder={fullPreviewUrl}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  OG Title (optional)
                </label>
                <input
                  type="text"
                  value={ogTitle}
                  onChange={(e) => setOgTitle(e.target.value)}
                  placeholder="Optional social share title"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  OG Description (optional)
                </label>
                <input
                  type="text"
                  value={ogDesc}
                  onChange={(e) => setOgDesc(e.target.value)}
                  placeholder="Optional social share summary"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                  OG Image URL (optional)
                </label>
                <input
                  type="url"
                  value={ogImage}
                  onChange={(e) => setOgImage(e.target.value)}
                  placeholder="Defaults to cover image"
                />
              </div>
            </div>
          </section>

          {/* D. JSON-LD Schema */}
          <section className="card space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3">
              <div className="flex items-center gap-2">
                <Code2 className="w-4 h-4 text-[var(--color-primary)]" />
                <h2 className="!text-base font-semibold">D. JSON-LD Structured Data</h2>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => insertSchemaTemplate("article")}
                  className="px-2.5 py-1 rounded text-xs font-semibold border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]"
                >
                  + Insert Article Schema
                </button>
                <button
                  type="button"
                  onClick={() => insertSchemaTemplate("faq")}
                  className="px-2.5 py-1 rounded text-xs font-semibold border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]"
                >
                  + Insert FAQ Schema
                </button>
                <button
                  type="button"
                  onClick={() => insertSchemaTemplate("howto")}
                  className="px-2.5 py-1 rounded text-xs font-semibold border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)]"
                >
                  + Insert HowTo Schema
                </button>
              </div>
            </div>

            <textarea
              rows={8}
              value={schemaText}
              onChange={(e) => setSchemaText(e.target.value)}
              placeholder='Paste valid JSON-LD object or array (e.g. FAQPage, HowTo, BlogPosting)...'
              className="font-mono text-xs"
            />

            {!schemaValidation.valid ? (
              <div className="p-3 rounded bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-600" />
                {schemaValidation.error}
              </div>
            ) : schemaText.trim() ? (
              <p className="text-xs text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Valid JSON-LD schema ready to store.
              </p>
            ) : null}
          </section>
        </div>

        {/* Right Sidebar Column */}
        <div className="lg:col-span-4 space-y-6">
          {/* F. Publishing Options */}
          <section className="card space-y-4">
            <h2 className="!text-base font-semibold border-b border-[var(--color-border)] pb-3">
              F. Publishing Options
            </h2>

            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--color-muted)]">Current Status</span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase ${
                  status === "published"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {status}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {BLOG_CONFIG.blog.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Author Name
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Publisher Name
              </label>
              <input
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Publish Date (optional)
              </label>
              <input
                type="datetime-local"
                value={publishedAt}
                onChange={(e) => setPublishedAt(e.target.value)}
              />
            </div>
          </section>

          {/* E. Featured Image */}
          <section className="card space-y-4">
            <h2 className="!text-base font-semibold border-b border-[var(--color-border)] pb-3">
              E. Featured Cover Image
            </h2>

            {coverPreviewUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-[var(--color-border)] bg-[var(--color-surface)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={coverPreviewUrl}
                  alt="Cover preview"
                  className="w-full h-44 object-cover"
                />
                <button
                  type="button"
                  onClick={handleRemoveCoverImage}
                  className="mt-2 w-full btn btn-secondary !min-h-[36px] !text-xs text-red-700 border-red-200"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove Cover Image
                </button>
              </div>
            ) : (
              <div className="border-2 border-dashed border-[var(--color-border)] rounded-lg p-6 text-center bg-[var(--color-surface)]">
                <ImageIcon className="w-8 h-8 mx-auto mb-2 text-[var(--color-muted)]" />
                <p className="text-xs text-[var(--color-muted)]">
                  JPG, PNG, or WEBP up to {BLOG_CONFIG.blog.maxUploadSizeLabel}
                </p>
              </div>
            )}

            <label className="btn btn-secondary w-full !min-h-[40px] !text-xs cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              Choose Image File
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFilePick}
                className="hidden"
              />
            </label>

            {imageError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded p-2">
                {imageError}
              </p>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                Or External Image URL
              </label>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => {
                  setCoverImageFile(null);
                  setCoverImageUrl(e.target.value);
                  setCoverPreviewUrl(e.target.value);
                }}
                placeholder="https://..."
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
