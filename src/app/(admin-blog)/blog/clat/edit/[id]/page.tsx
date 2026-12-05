import { notFound } from "next/navigation";
import AdminBlogShell from "@/components/blog-admin/AdminBlogShell";
import ArticleEditorForm from "@/components/blog-admin/ArticleEditorForm";
import { requireBlogEditorPage } from "@/lib/blog/require-editor-page";
import { getBlogById, listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";

export default async function ClatBlogPortalEditPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireBlogEditorPage(
    `/blog/clat/edit/${id}`,
    "/blog/clat"
  );
  const [article, { total }] = await Promise.all([
    getBlogById(id),
    listBlogs({ page: 1, limit: 1, includeDrafts: true }),
  ]);

  if (!article) {
    notFound();
  }

  return (
    <AdminBlogShell
      articleCount={total}
      userName={user.name}
      userRole={user.role}
      basePath="/blog/clat"
      logoutRedirect="/blog/clat"
    >
      <ArticleEditorForm
        mode="edit"
        initialArticle={article}
        basePath="/blog/clat"
      />
    </AdminBlogShell>
  );
}
