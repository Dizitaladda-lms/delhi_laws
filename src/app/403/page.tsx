import Link from "next/link";
import { ShieldAlert, ArrowLeft } from "lucide-react";

export default function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-surface)] px-4">
      <div className="max-w-md w-full bg-[var(--color-paper)] border border-[var(--color-border)] rounded-xl p-8 text-center shadow-sm">
        <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-2xl font-semibold text-[var(--color-primary)] mb-2">
          403 — Access Denied
        </h1>
        <p className="text-sm text-[var(--color-muted)] mb-6">
          You do not have permission to access the Blog &amp; SEO Studio. Only Admin and SEO Admin
          accounts are authorized.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/blog" className="btn btn-secondary">
            <ArrowLeft className="w-4 h-4" />
            Back to Blog
          </Link>
          <Link href="/login" className="btn btn-primary">
            Switch Account
          </Link>
        </div>
      </div>
    </div>
  );
}
