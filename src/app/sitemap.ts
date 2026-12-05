import type { MetadataRoute } from "next";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { getAllPublishedSlugsForSitemap } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = BLOG_CONFIG.siteUrl;
  const now = new Date();
  const publishedBlogs = await getAllPublishedSlugsForSitemap();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${baseUrl}/blog`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${baseUrl}/courses`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${baseUrl}/current-affairs`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/exam/clat`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/exam/ailet`, lastModified: now, changeFrequency: "monthly", priority: 0.8 },
    { url: `${baseUrl}/faculty`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/results`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/about`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/enquiry`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ];

  const blogRoutes: MetadataRoute.Sitemap = publishedBlogs.map((blog) => ({
    url: `${baseUrl}/blog/${blog.slug}`,
    lastModified: new Date(blog.updatedAt || blog.publishedAt || now),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  return [...staticRoutes, ...blogRoutes];
}
