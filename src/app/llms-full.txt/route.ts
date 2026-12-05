import { NextResponse } from "next/server";
import { BLOG_CONFIG } from "@/lib/blog/config";
import { listBlogs, getBlogBySlug } from "@/lib/blog/store";
import { sanitizePlainText } from "@/lib/blog/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const { items } = await listBlogs({ page: 1, limit: 30, includeDrafts: false });
  const sections: string[] = [
    `# ${BLOG_CONFIG.brandName} — Full Knowledge Index`,
    `Website: ${BLOG_CONFIG.siteUrl}`,
    `Publisher: ${BLOG_CONFIG.defaultPublisher}`,
    "",
  ];

  for (const item of items) {
    const full = await getBlogBySlug(item.slug, false);
    if (!full) continue;
    sections.push(
      `## ${full.title}`,
      `URL: ${BLOG_CONFIG.siteUrl}/blog/${full.slug}`,
      `Category: ${full.category}`,
      `Author: ${full.author}`,
      `Published: ${full.publishedAt || full.createdAt}`,
      `Summary: ${full.metaDesc}`,
      `Keywords: ${full.keywords.join(", ")}`,
      "",
      sanitizePlainText(full.content),
      "",
      "---",
      ""
    );
  }

  return new NextResponse(sections.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
