"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { BLOG_CONFIG } from "@/lib/blog/config";

export default function BlogPortalLogin() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: identifier, password }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        const msg = json.message || "Invalid Blog Portal ID or password.";
        setError(msg);
        toast.error(msg);
        setLoading(false);
        return;
      }

      if (json.data.user.role !== "admin" && json.data.user.role !== "seoadmin") {
        router.push("/403");
        return;
      }

      toast.success("Signed in to Blog Portal.");
      router.refresh();
    } catch {
      setError("Unable to reach authentication server. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-surface)] flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[var(--color-paper)] border border-[var(--color-border)] rounded-xl p-7 sm:p-8 shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-[var(--color-primary)] text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)]">
              {BLOG_CONFIG.brandName}
            </p>
            <h1 className="!text-xl font-semibold text-[var(--color-primary)]">
              CLAT Blog Portal
            </h1>
          </div>
        </div>

        <p className="text-sm text-[var(--color-muted)] mb-6">
          Sign in with your environment-configured Portal ID (or Email) and Password to
          manage articles, SEO schemas, and sitemap publishing.
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
              Portal ID or Email
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                autoComplete="username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="Enter BLOG_PORTAL_ID or Admin Email"
                className="!pl-9"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="!pl-9 !pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--color-muted)] hover:text-[var(--color-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="btn btn-primary w-full mt-2"
          >
            {loading ? "Signing in..." : "Access Blog Portal"}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[var(--color-border)] flex items-center justify-between text-xs text-[var(--color-muted)]">
          <Link href="/blog" className="hover:text-[var(--color-primary)] hover:underline">
            ← View Public Blog
          </Link>
          <span>Protected CMS</span>
        </div>
      </div>
    </div>
  );
}
