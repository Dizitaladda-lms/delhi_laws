"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  List,
  Share2,
  User,
} from "lucide-react";
import type { BlogArticle, BlogListItem, TocHeading } from "@/lib/blog/types";

interface ArticleClientProps {
  article: BlogArticle;
  headings: TocHeading[];
  previous: BlogListItem | null;
  next: BlogListItem | null;
  related: BlogListItem[];
  articleUrl: string;
}

function formatDate(iso: string | null): string {
  if (!iso) return "Draft";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return "Recent";
  }
}

export default function ArticleClient({
  article,
  headings,
  previous,
  next,
  related,
  articleUrl,
}: ArticleClientProps) {
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(articleUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <article className="bg-[var(--color-paper)]">
      {/* Draft Banner when previewed by Admin/SEO Admin */}
      {article.status === "draft" && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 py-2.5 px-4 text-center text-sm font-medium">
          Preview Mode: This article is currently a <strong>Draft</strong> and is set to{" "}
          <code>noindex</code> for search engines.
        </div>
      )}

      {/* Article Header */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)] py-8 sm:py-12">
        <div className="container-custom max-w-5xl">
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className="mb-5">
            <ol className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
              <li>
                <Link href="/" className="hover:text-[var(--color-primary)]">
                  Home
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link href="/blog" className="hover:text-[var(--color-primary)]">
                  Blog
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li>
                <Link
                  href={`/blog?category=${encodeURIComponent(article.category)}`}
                  className="hover:text-[var(--color-primary)]"
                >
                  {article.category}
                </Link>
              </li>
              <li aria-hidden="true">/</li>
              <li className="text-[var(--color-primary)] font-medium truncate max-w-[220px] sm:max-w-xs">
                {article.title}
              </li>
            </ol>
          </nav>

          {/* Category Badge */}
          <div className="mb-4">
            <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-[var(--color-primary)] text-white">
              {article.category}
            </span>
          </div>

          {/* Single H1 */}
          <h1 className="heading-display mb-5">{article.title}</h1>

          {/* Meta row */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[var(--color-muted)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-ink)]">
              <User className="w-4 h-4" aria-hidden="true" />
              {article.author}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <time dateTime={article.publishedAt || article.createdAt}>
                {formatDate(article.publishedAt || article.createdAt)}
              </time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4" aria-hidden="true" />
              {article.readTime} min read
            </span>
          </div>

          {/* Optional Featured Image */}
          {article.coverImage && (
            <div className="mt-7 rounded-lg overflow-hidden border border-[var(--color-border)] bg-[var(--color-paper)]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={article.coverImage}
                alt={article.title}
                decoding="async"
                className="w-full max-h-[460px] object-cover"
              />
            </div>
          )}
        </div>
      </header>

      {/* Main Content + Sticky Sidebar TOC */}
      <div className="container-custom max-w-6xl py-10 sm:py-14">
        {/* Mobile Table of Contents Accordion */}
        {headings.length > 0 && (
          <div className="lg:hidden mb-8 border border-[var(--color-border)] rounded-lg bg-[var(--color-surface)]">
            <button
              type="button"
              aria-expanded={mobileTocOpen}
              onClick={() => setMobileTocOpen((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-semibold text-[var(--color-primary)]"
            >
              <span className="inline-flex items-center gap-2">
                <List className="w-4 h-4" aria-hidden="true" />
                Table of Contents ({headings.length})
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  mobileTocOpen ? "rotate-180" : ""
                }`}
                aria-hidden="true"
              />
            </button>
            {mobileTocOpen && (
              <nav aria-label="Mobile table of contents" className="px-4 pb-4 border-t border-[var(--color-border)] pt-3">
                <ul className="space-y-2">
                  {headings.map((h) => (
                    <li key={h.id} className={h.level === 3 ? "pl-4" : ""}>
                      <a
                        href={`#${h.id}`}
                        onClick={() => setMobileTocOpen(false)}
                        className="text-sm text-[var(--color-ink)] hover:text-[var(--color-primary)] hover:underline block py-0.5"
                      >
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Desktop Sticky TOC Sidebar */}
          {headings.length > 0 && (
            <aside className="hidden lg:block lg:col-span-4 xl:col-span-3 blog-toc-sticky">
              <div className="border border-[var(--color-border)] rounded-lg bg-[var(--color-surface)] p-5">
                <p className="text-xs font-bold uppercase tracking-wider text-[var(--color-muted)] mb-3 flex items-center gap-2">
                  <List className="w-4 h-4" aria-hidden="true" />
                  Table of Contents
                </p>
                <nav aria-label="Table of contents">
                  <ul className="space-y-2">
                    {headings.map((h) => (
                      <li key={h.id} className={h.level === 3 ? "pl-3.5" : ""}>
                        <a
                          href={`#${h.id}`}
                          className="text-sm text-[var(--color-ink)] hover:text-[var(--color-primary)] hover:underline block leading-snug py-0.5"
                        >
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>
            </aside>
          )}

          {/* Rich Article Body */}
          <div
            className={
              headings.length > 0
                ? "lg:col-span-8 xl:col-span-9 min-w-0"
                : "lg:col-span-10 lg:col-start-2 min-w-0"
            }
          >
            <div
              className="blog-prose"
              dangerouslySetInnerHTML={{ __html: article.content }}
            />

            {/* Keywords */}
            {article.keywords.length > 0 && (
              <div className="mt-10 pt-6 border-t border-[var(--color-border)] flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mr-1">
                  Topics:
                </span>
                {article.keywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-3 py-1 rounded-full text-xs bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-ink)]"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            )}

            {/* Share Bar */}
            <div className="mt-8 p-5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-primary)]">
                <Share2 className="w-4 h-4" aria-hidden="true" />
                Share this article
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="btn btn-secondary !min-h-[38px] !px-3.5 !text-xs"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      Copy Link
                    </>
                  )}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(`${article.title} ${articleUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary !min-h-[38px] !px-3.5 !text-xs"
                >
                  WhatsApp
                </a>
                <a
                  href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(articleUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary !min-h-[38px] !px-3.5 !text-xs"
                >
                  LinkedIn
                </a>
              </div>
            </div>

            {/* Author / Publisher Card */}
            <div className="mt-8 p-6 rounded-lg border border-[var(--color-border)] bg-[var(--color-paper)] flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-[var(--color-primary)] text-white flex items-center justify-center font-semibold text-lg flex-shrink-0">
                {(article.author || "D").charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[var(--color-muted)] font-semibold">
                  Published by {article.publisher}
                </p>
                <p className="text-base font-semibold text-[var(--color-primary)]">
                  {article.author}
                </p>
                <p className="text-sm text-[var(--color-muted)] mt-1">
                  Editorial &amp; Academic Mentorship Team at {article.publisher}, guiding
                  CLAT &amp; AILET aspirants toward top National Law Universities.
                </p>
              </div>
            </div>

            {/* Previous / Next Article Navigation */}
            {(previous || next) && (
              <nav
                aria-label="Previous and next articles"
                className="mt-10 pt-8 border-t border-[var(--color-border)] grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                {previous ? (
                  <Link
                    href={`/blog/${previous.slug}`}
                    className="p-4 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-primary)] transition-colors flex flex-col gap-1"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted)]">
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      Previous Article
                    </span>
                    <span className="text-sm font-semibold text-[var(--color-primary)] line-clamp-2">
                      {previous.title}
                    </span>
                  </Link>
                ) : (
                  <div />
                )}

                {next && (
                  <Link
                    href={`/blog/${next.slug}`}
                    className="p-4 rounded-lg border border-[var(--color-border)] hover:border-[var(--color-primary)] transition-colors flex flex-col gap-1 sm:text-right sm:items-end"
                  >
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--color-muted)]">
                      Next Article
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-semibold text-[var(--color-primary)] line-clamp-2">
                      {next.title}
                    </span>
                  </Link>
                )}
              </nav>
            )}
          </div>
        </div>
      </div>

      {/* Related Articles */}
      {related.length > 0 && (
        <section className="section-padding border-t border-[var(--color-border)] bg-[var(--color-surface)]">
          <div className="container-custom max-w-6xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="heading-display !text-2xl">Related Articles</h2>
              <Link
                href="/blog"
                className="text-sm font-semibold text-[var(--color-primary)] hover:underline inline-flex items-center gap-1"
              >
                View All
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((item) => (
                <article
                  key={item.id}
                  className="bg-[var(--color-paper)] border border-[var(--color-border)] rounded-lg overflow-hidden card-hover flex flex-col"
                >
                  <div className="p-5 flex flex-col flex-1">
                    <span className="text-xs font-semibold text-[var(--color-muted)] mb-2">
                      {item.category}
                    </span>
                    <h3 className="!text-base font-semibold text-[var(--color-primary)] mb-2 line-clamp-2">
                      <Link href={`/blog/${item.slug}`} className="hover:underline">
                        {item.title}
                      </Link>
                    </h3>
                    <p className="text-sm text-[var(--color-muted)] line-clamp-2 mb-4 flex-1">
                      {item.metaDesc}
                    </p>
                    <Link
                      href={`/blog/${item.slug}`}
                      className="text-sm font-semibold text-[var(--color-primary)] inline-flex items-center gap-1 hover:underline"
                    >
                      Read More
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}
    </article>
  );
}
