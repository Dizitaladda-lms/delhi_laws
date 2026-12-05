import type { MetadataRoute } from "next";
import { BLOG_CONFIG } from "@/lib/blog/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/blog", "/blog/"],
        disallow: ["/admin/", "/seo/", "/blog/clat", "/api/", "/dashboard/"],
      },
    ],
    sitemap: `${BLOG_CONFIG.siteUrl}/sitemap.xml`,
  };
}
