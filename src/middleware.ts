import { NextRequest, NextResponse } from "next/server";
import {
  BLOG_SESSION_COOKIE,
  isBlogEditorRole,
  verifyBlogToken,
} from "@/lib/blog/auth";

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Protect Blog CMS / SEO Studio routes
  const isProtectedBlogPortalSubroute =
    pathname.startsWith("/blog/clat/create") || pathname.startsWith("/blog/clat/edit");

  if (
    pathname.startsWith("/admin/blogs") ||
    pathname.startsWith("/seo/blogs") ||
    isProtectedBlogPortalSubroute
  ) {
    const token = request.cookies.get(BLOG_SESSION_COOKIE)?.value;
    if (!token) {
      const loginTarget = isProtectedBlogPortalSubroute ? "/blog/clat" : "/login";
      const loginUrl = new URL(loginTarget, request.url);
      if (!isProtectedBlogPortalSubroute) {
        loginUrl.searchParams.set("next", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }

    const user = await verifyBlogToken(token);
    if (!user) {
      const loginTarget = isProtectedBlogPortalSubroute ? "/blog/clat" : "/login";
      const loginUrl = new URL(loginTarget, request.url);
      if (!isProtectedBlogPortalSubroute) {
        loginUrl.searchParams.set("next", pathname);
      }
      return NextResponse.redirect(loginUrl);
    }

    if (!isBlogEditorRole(user.role)) {
      return NextResponse.redirect(new URL("/403", request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     * - public folder
     * - api routes
     */
    "/((?!_next/static|_next/image|favicon.ico|public/|api/).*)",
  ],
};
