import AdminBlogShell from "@/components/blog-admin/AdminBlogShell";
import ArticleEditorForm from "@/components/blog-admin/ArticleEditorForm";
import { requireBlogEditorPage } from "@/lib/blog/require-editor-page";
import { listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export default async function ClatBlogPortalCreatePage() {
  const user = await requireBlogEditorPage("/blog/clat/create", "/blog/clat");
  const { total } = await listBlogs({ page: 1, limit: 1, includeDrafts: true });

  return (
    <AdminBlogShell
      articleCount={total}
      userName={user.name}
      userRole={user.role}
      basePath="/blog/clat"
      logoutRedirect="/blog/clat"
    >
      <ArticleEditorForm mode="create" basePath="/blog/clat" />
    </AdminBlogShell>
  );
}
