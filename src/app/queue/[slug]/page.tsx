import Link from "next/link";
import { notFound } from "next/navigation";
import { apiPublic } from "@/lib/api-server";
import { JoinForm } from "./join-form";

export const dynamic = "force-dynamic";

export default async function PublicQueuePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let data: {
    business: { id: string; name: string; description: string | null; category: string | null };
    queueOpen: boolean;
    services: { id: string; name: string; description: string | null; duration_minutes: number }[];
    waitingCount: number;
  } | null = null;
  try {
    data = await apiPublic(`/api/public/by-slug/${slug}`);
  } catch {
    data = null;
  }
  if (!data?.business) notFound();
  const { business } = data;

  return (
    <div className="min-h-screen bg-base">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-md items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-bold tracking-tight">
            Qless<span className="text-accent">.</span>
          </Link>
          <span className="text-xs text-ink-muted">Live queue</span>
        </div>
      </header>

      <main className="mx-auto max-w-md px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          {business.category ?? "Service business"}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {business.name}
        </h1>
        {business.description && (
          <p className="mt-2 text-sm text-ink-muted">{business.description}</p>
        )}
        <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium">
          <span
            aria-hidden
            className={`h-2 w-2 rounded-full ${(data.waitingCount ?? 0) > 0 ? "bg-warning" : "bg-success"}`}
          />
          {data.waitingCount ?? 0} waiting now
        </p>

        <div className="mt-6">
          <JoinForm
            businessId={business.id}
            businessName={business.name}
            queueOpen={data.queueOpen}
            services={data.services ?? []}
          />
        </div>

        <p className="mt-4 text-center text-sm">
          <Link
            href={`/book/${slug}`}
            className="font-semibold text-accent hover:underline"
          >
            Or book an appointment ahead
          </Link>
        </p>
        <p className="mt-3 text-center text-xs text-ink-muted">
          No account needed. Keep your ticket link — it&apos;s your proof of
          place.
        </p>
      </main>
    </div>
  );
}
