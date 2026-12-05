import { redirect } from "next/navigation";
import { getServerBlogSession, isBlogEditorRole } from "./auth";
import type { AuthUser } from "./types";

export async function requireBlogEditorPage(
  currentPath: string,
  loginPath = "/login"
): Promise<AuthUser> {
  const user = await getServerBlogSession();
  if (!user) {
    redirect(
      loginPath === "/login"
        ? `/login?next=${encodeURIComponent(currentPath)}`
        : loginPath
    );
  }
  if (!isBlogEditorRole(user.role)) {
    redirect("/403");
  }
  return user;
}
