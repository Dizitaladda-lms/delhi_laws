import type { Metadata } from "next";
import FAQSection from "@/components/home/FAQSection";
import { BLOG_CONFIG } from "@/lib/blog/config";
import {
  buildBlogListingJsonLd,
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  serializeJsonLd,
} from "@/lib/blog/schema";
import { listBlogs } from "@/lib/blog/store";
import BlogListingClient from "./BlogListingClient";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const canonical = `${BLOG_CONFIG.siteUrl}/blog`;
  return {
    title: BLOG_CONFIG.defaultMeta.title,
    description: BLOG_CONFIG.defaultMeta.description,
    keywords: BLOG_CONFIG.defaultMeta.keywords,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      url: canonical,
      title: BLOG_CONFIG.defaultMeta.title,
      description: BLOG_CONFIG.defaultMeta.description,
      siteName: BLOG_CONFIG.brandName,
      images: [{ url: BLOG_CONFIG.logo, alt: BLOG_CONFIG.brandName }],
    },
    twitter: {
      card: "summary_large_image",
      title: BLOG_CONFIG.defaultMeta.title,
      description: BLOG_CONFIG.defaultMeta.description,
      images: [BLOG_CONFIG.logo],
    },
  };
}

export default async function BlogListingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string }>;
}) {
  const resolvedParams = await searchParams;
  const page = Math.max(1, Number(resolvedParams.page) || 1);
  const category = resolvedParams.category || "All";

  const initialData = await listBlogs({
    page,
    limit: BLOG_CONFIG.blog.postsPerPage,
    category: category !== "All" ? category : undefined,
    includeDrafts: false,
  });

  const blogJsonLd = buildBlogListingJsonLd();
  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: BLOG_CONFIG.siteUrl },
    { name: "Blog", url: `${BLOG_CONFIG.siteUrl}/blog` },
  ]);
  const orgJsonLd = buildOrganizationJsonLd();

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(blogJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(orgJsonLd) }}
      />

      <BlogListingClient
        initialData={initialData}
        initialCategory={category}
        initialPage={page}
      />

      <FAQSection />
    </>
  );
}
