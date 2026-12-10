import FigmaHomePage from "@/components/home/FigmaHomePage";
import { listBlogs } from "@/lib/blog/store";
import { HOME_METADATA } from "@/lib/home-metadata";

export const metadata = HOME_METADATA;
export const dynamic = "force-dynamic";

export default async function HomePage() {
  let latestBlogs: Awaited<ReturnType<typeof listBlogs>>["items"] = [];
  try {
    const res = await listBlogs({
      page: 1,
      limit: 3,
      includeDrafts: false,
    });
    latestBlogs = res.items;
  } catch {
    latestBlogs = [];
  }

  return <FigmaHomePage latestBlogs={latestBlogs} />;
}
