import { redirect } from "next/navigation";

export default async function AuthLoginAliasPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith("/") ? params.next : undefined;
  redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
}
