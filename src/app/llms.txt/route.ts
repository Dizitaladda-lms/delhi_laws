import { NextResponse } from "next/server";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export async function GET() {
  const { items } = await listBlogs({ page: 1, limit: 50, includeDrafts: false });
  const lines = [
    `# ${BLOG_CONFIG.brandName}`,
    "",
    `> ${BLOG_CONFIG.defaultMeta.description}`,
    "",
    `## Key Links`,
    `- Home: ${BLOG_CONFIG.siteUrl}/`,
    `- Blog: ${BLOG_CONFIG.siteUrl}/blog`,
    `- Sitemap: ${BLOG_CONFIG.siteUrl}/sitemap.xml`,
    `- Full AI Index: ${BLOG_CONFIG.siteUrl}/llms-full.txt`,
    "",
    `## Published Articles (${items.length})`,
    ...items.map(
      (item) =>
        `- [${item.title}](${BLOG_CONFIG.siteUrl}/blog/${item.slug}): ${item.metaDesc}`
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
