"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ExternalLink,
  FilePlus2,
  FileText,
  Globe,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { BLOG_CONFIG } from "@/lib/blog/config";

interface AdminBlogShellProps {
  children: React.ReactNode;
  articleCount?: number;
  userName?: string;
  userRole?: string;
  basePath?: string;
  logoutRedirect?: string;
}

export default function AdminBlogShell({
  children,
  articleCount,
  userName = "Admin",
  userRole = "admin",
  basePath = "/admin/blogs",
  logoutRedirect = "/login",
}: AdminBlogShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const navItems = [
    {
      label: "Blog Dashboard",
      href: basePath,
      icon: LayoutDashboard,
      active:
        pathname === basePath ||
        pathname === "/admin/blogs" ||
        pathname === "/seo/blogs",
    },
    {
      label: "Create Article",
      href: `${basePath}/create`,
      icon: FilePlus2,
      active: pathname.startsWith(`${basePath}/create`),
    },
  ];

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      toast.success("Logged out.");
      router.push(logoutRedirect);
      router.refresh();
    } catch {
      toast.error("Logout failed.");
    } finally {
      setLoggingOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#111111] text-white">
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
        <Link href={basePath} className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-md bg-white text-[#111111] flex items-center justify-center font-bold text-sm">
            DL
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">{BLOG_CONFIG.brandName}</p>
            <p className="text-[11px] text-neutral-400 uppercase tracking-wider">
              Blog &amp; SEO Studio
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1 text-neutral-400 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Blog CMS navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                item.active
                  ? "bg-white text-[#111111]"
                  : "text-neutral-300 hover:bg-white/10 hover:text-white"
              }`}
            >
              <span className="inline-flex items-center gap-2.5">
                <Icon className="w-4 h-4" aria-hidden="true" />
                {item.label}
              </span>
              {item.label === "Blog Dashboard" && typeof articleCount === "number" && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                    item.active
                      ? "bg-[#111111] text-white"
                      : "bg-white/15 text-neutral-200"
                  }`}
                >
                  {articleCount}
                </span>
              )}
            </Link>
          );
        })}

        <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
          <p className="px-3 pb-1 text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
            Public &amp; SEO
          </p>
          <Link
            href="/blog"
            target="_blank"
            className="flex items-center justify-between px-3 py-2 rounded-md text-sm text-neutral-300 hover:bg-white/10 hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <Globe className="w-4 h-4" aria-hidden="true" />
              Live Blog
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
          </Link>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between px-3 py-2 rounded-md text-sm text-neutral-300 hover:bg-white/10 hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <FileText className="w-4 h-4" aria-hidden="true" />
              Sitemap XML
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-60" aria-hidden="true" />
          </a>
        </div>
      </nav>

      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="px-2">
          <p className="text-xs font-medium text-white truncate">{userName}</p>
          <p className="text-[11px] text-neutral-400 uppercase">{userRole}</p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          disabled={loggingOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md text-sm font-medium bg-white/10 hover:bg-white/20 text-white transition-colors disabled:opacity-50"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          {loggingOut ? "Signing out..." : "Logout"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--color-surface)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 flex-shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-[var(--color-paper)] border-b border-[var(--color-border)] px-4 h-14 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-2 -ml-2 text-[var(--color-primary)]"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-semibold text-sm text-[var(--color-primary)]">
            Blog &amp; SEO Studio
          </span>
          <Link href={`${basePath}/create`} className="text-xs font-semibold underline">
            + New
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
