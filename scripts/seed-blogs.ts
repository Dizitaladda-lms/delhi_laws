import { SEED_BLOG_ARTICLES } from "../src/lib/blog/seed-data";
import { createBlog, getBlogBySlug } from "../src/lib/blog/store";
import { syncStaticSitemap } from "../src/lib/blog/sitemap-sync";

async function main() {
  console.log("Seeding blog articles...");
  let createdCount = 0;

  for (const item of SEED_BLOG_ARTICLES) {
    const existing = await getBlogBySlug(item.slug, true);
    if (existing) continue;
    await createBlog({
      title: item.title,
      slug: item.slug,
      content: item.content,
      category: item.category,
      metaTitle: item.metaTitle,
      metaDesc: item.metaDesc,
      keywords: item.keywords,
      author: item.author,
      publisher: item.publisher,
      coverImage: item.coverImage,
      schema: item.schema,
      status: item.status,
      publishedAt: item.publishedAt,
    });
    createdCount += 1;
  }

  await syncStaticSitemap();
  console.log(`Done. Seeded ${createdCount} new blog articles and synced sitemap.xml.`);
}

main().catch((err) => {
  console.error("Blog seed error:", err);
  process.exit(1);
});
