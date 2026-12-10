import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FAQSection from "@/components/home/FAQSection";
import { getServerBlogSession, isBlogEditorRole } from "@/lib/blog/auth";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { extractTocHeadings } from "@/lib/blog/sanitize";
import {
  buildArticleJsonLd,
  buildBreadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/blog/schema";
import { getAdjacentAndRelatedArticles, getBlogBySlug } from "@/lib/blog/store";
import ArticleClient from "./ArticleClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const session = await getServerBlogSession();
  const isEditor = isBlogEditorRole(session?.role);
  let article = null;
  try {
    article = await getBlogBySlug(slug, isEditor);
  } catch {
    article = null;
  }

  if (!article) {
    return {
      title: "Article Not Found",
      robots: { index: false, follow: false },
    };
  }

  const canonical = article.canonicalUrl || `${BLOG_CONFIG.siteUrl}/blog/${article.slug}`;
  const ogTitle = article.ogTitle || article.metaTitle || article.title;
  const ogDescription = article.ogDesc || article.metaDesc;
  const ogImage = article.ogImage || article.coverImage || BLOG_CONFIG.logo;
  const isDraft = article.status !== "published";

  return {
    title: article.metaTitle || article.title,
    description: article.metaDesc,
    keywords: article.keywords,
    authors: [{ name: article.author }],
    publisher: article.publisher,
    alternates: { canonical },
    robots: isDraft
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type: "article",
      url: canonical,
      title: ogTitle,
      description: ogDescription,
      publishedTime: article.publishedAt || article.createdAt,
      modifiedTime: article.updatedAt,
      authors: [article.author],
      section: article.category,
      images: [{ url: ogImage, alt: article.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [ogImage],
    },
  };
}

export default async function BlogArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getServerBlogSession();
  const isEditor = isBlogEditorRole(session?.role);

  let article = null;
  try {
    article = await getBlogBySlug(slug, isEditor);
  } catch {
    article = null;
  }
  if (!article) {
    notFound();
  }

  const headings = extractTocHeadings(article.content);
  const { previous, next, related } = await getAdjacentAndRelatedArticles(article);
  const articleUrl = article.canonicalUrl || `${BLOG_CONFIG.siteUrl}/blog/${article.slug}`;

  const articleJsonLd = buildArticleJsonLd(article);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: BLOG_CONFIG.siteUrl },
    { name: "Blog", url: `${BLOG_CONFIG.siteUrl}/blog` },
    {
      name: article.category,
      url: `${BLOG_CONFIG.siteUrl}/blog?category=${encodeURIComponent(article.category)}`,
    },
    { name: article.title, url: articleUrl },
  ]);

  const customSchemas = Array.isArray(article.schema)
    ? article.schema
    : article.schema
      ? [article.schema]
      : [];

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(articleJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      {customSchemas.map((schemaNode, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(schemaNode) }}
        />
      ))}

      <ArticleClient
        article={article}
        headings={headings}
        previous={previous}
        next={next}
        related={related}
        articleUrl={articleUrl}
      />

      <FAQSection />
    </>
  );
}
