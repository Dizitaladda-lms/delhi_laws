import { redirect } from "next/navigation";
import AdminBlogShell from "@/components/blog-admin/AdminBlogShell";
import BlogDashboardClient from "@/components/blog-admin/BlogDashboardClient";
import BlogPortalLogin from "@/components/blog-admin/BlogPortalLogin";
import { getServerBlogSession, isBlogEditorRole } from "@/lib/blog/auth";
import { listBlogs } from "@/lib/blog/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function ClatBlogPortalPage() {
  const user = await getServerBlogSession();
  if (!user) {
    return <BlogPortalLogin />;
  }
  if (!isBlogEditorRole(user.role)) {
    redirect("/403");
  }

  let initialData = {
    items: [] as Awaited<ReturnType<typeof listBlogs>>["items"],
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
    hasPrev: false,
    hasNext: false,
    categories: [] as string[],
  };
  let dbError: string | null = null;

  try {
    initialData = await listBlogs({
      page: 1,
      limit: 10,
      includeDrafts: true,
    });
  } catch (err) {
    dbError =
      err instanceof Error
        ? err.message
        : "Unable to connect to Neon PostgreSQL database.";
  }

  return (
    <AdminBlogShell
      articleCount={initialData.total}
      userName={user.name}
      userRole={user.role}
      basePath="/blog/clat"
      logoutRedirect="/blog/clat"
    >
      {dbError && (
        <div className="mb-4 p-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-950 text-sm">
          <strong>Database Notice:</strong> {dbError} — Make sure{" "}
          <code>DATABASE_URL</code> is configured in <code>.env</code> and run{" "}
          <code>npx prisma db push</code>.
        </div>
      )}
      <BlogDashboardClient initialData={initialData} basePath="/blog/clat" />
    </AdminBlogShell>
  );
}
