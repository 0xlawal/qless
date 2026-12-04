import Link from "next/link";
import { notFound } from "next/navigation";
import { apiPublic } from "@/lib/api-server";
import { BookClient } from "./book-client";

export const dynamic = "force-dynamic";

export default async function BookPage({
  params,
}: {
  params: Promise<{ businessSlug: string }>;
}) {
  const { businessSlug } = await params;
  let data: {
    business: { id: string; name: string };
    services: { id: string; name: string; description: string | null; duration_minutes: number }[];
  } | null = null;
  try {
    data = await apiPublic(`/api/public/by-slug/${businessSlug}`);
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
          <span className="text-xs text-ink-muted">Book ahead</span>
        </div>
      </header>
      <main className="mx-auto max-w-md px-6 py-8">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent">
          Appointment
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">
          {business.name}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Pick a service, day and time. Or{" "}
          <Link
            href={`/queue/${businessSlug}`}
            className="font-medium text-accent"
          >
            join the walk-in queue
          </Link>{" "}
          instead.
        </p>
        <div className="mt-6">
          <BookClient
            businessId={business.id}
            businessName={business.name}
            businessSlug={businessSlug}
            services={data.services ?? []}
          />
        </div>
      </main>
    </div>
  );
}
