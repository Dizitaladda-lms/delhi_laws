import fs from "node:fs";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { BLOG_CONFIG } from "./config";
import { getAllPublishedSlugsForSitemap } from "./store";

function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const STATIC_PATHS = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/blog", changefreq: "daily", priority: "0.9" },
  { path: "/courses", changefreq: "weekly", priority: "0.8" },
  { path: "/current-affairs", changefreq: "daily", priority: "0.8" },
  { path: "/exam/clat", changefreq: "monthly", priority: "0.8" },
  { path: "/exam/ailet", changefreq: "monthly", priority: "0.8" },
  { path: "/faculty", changefreq: "monthly", priority: "0.7" },
  { path: "/results", changefreq: "monthly", priority: "0.7" },
  { path: "/about", changefreq: "monthly", priority: "0.6" },
  { path: "/enquiry", changefreq: "monthly", priority: "0.6" },
];

export async function buildSitemapXml(): Promise<string> {
  const publishedBlogs = await getAllPublishedSlugsForSitemap();
  const baseUrl = BLOG_CONFIG.siteUrl;
  const nowIso = new Date().toISOString();

  const staticEntries = STATIC_PATHS.map(
    (entry) => `  <url>
    <loc>${escapeXml(`${baseUrl}${entry.path}`)}</loc>
    <lastmod>${nowIso}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>
  </url>`
  );

  const blogEntries = publishedBlogs.map(
    (blog) => `  <url>
    <loc>${escapeXml(`${baseUrl}/blog/${blog.slug}`)}</loc>
    <lastmod>${new Date(blog.updatedAt || blog.publishedAt || nowIso).toISOString()}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`
  );

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[...staticEntries, ...blogEntries].join("\n")}
</urlset>
`;
}

export async function syncStaticSitemap(slug?: string): Promise<string> {
  const xml = await buildSitemapXml();
  try {
    const publicDir = path.join(process.cwd(), "public");
    if (fs.existsSync(publicDir)) {
      fs.writeFileSync(path.join(publicDir, "sitemap.xml"), xml, "utf-8");
    }
  } catch {
    // Serverless environments may have read-only filesystem; dynamic /sitemap.xml still serves fresh XML
  }

  try {
    revalidatePath("/sitemap.xml");
    revalidatePath("/blog");
    if (slug) revalidatePath(`/blog/${slug}`);
  } catch {
    // Outside Next.js request lifecycle (e.g. unit tests / CLI scripts)
  }

  return `${BLOG_CONFIG.siteUrl}/sitemap.xml`;
}
