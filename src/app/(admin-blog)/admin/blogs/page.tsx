import AdminBlogShell from "@/components/blog-admin/AdminBlogShell";
import BlogDashboardClient from "@/components/blog-admin/BlogDashboardClient";
import { requireBlogEditorPage } from "@/lib/blog/require-editor-page";
import { listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export default async function AdminBlogsDashboardPage() {
  const user = await requireBlogEditorPage("/admin/blogs");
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
    >
      <BlogDashboardClient initialData={initialData} />
    </AdminBlogShell>
  );
}
