import { redirect } from "next/navigation";
import AdminBlogShell from "@/components/blog-admin/AdminBlogShell";
import BlogDashboardClient from "@/components/blog-admin/BlogDashboardClient";
import BlogPortalLogin from "@/components/blog-admin/BlogPortalLogin";
import { getServerBlogSession, isBlogEditorRole } from "@/lib/blog/auth";
import { listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export default async function ClatBlogPortalPage() {
  const user = await getServerBlogSession();
  if (!user) {
    return <BlogPortalLogin />;
  }
  if (!isBlogEditorRole(user.role)) {
    redirect("/403");
  }

  const initialData = await listBlogs({
    page: 1,
    limit: 10,
    includeDrafts: true,
  });

  return (
    <AdminBlogShell
      articleCount={initialData.total}
      userName={user.name}
      userRole={user.role}
      basePath="/blog/clat"
      logoutRedirect="/blog/clat"
    >
      <BlogDashboardClient initialData={initialData} basePath="/blog/clat" />
    </AdminBlogShell>
  );
}
