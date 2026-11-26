import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth";
import {
  AddServiceForm,
  QueueToggle,
  ServiceList,
} from "./service-manager";

export default async function BusinessPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  const { supabase, role } = await requireMembership(businessId);

  const { data: business } = await supabase
    .from("businesses")
    .select("id, name, slug, description, category, queue_open")
    .eq("id", businessId)
    .single();
  if (!business) notFound();

  const { data: services } = await supabase
    .from("services")
    .select("id, name, description, duration_minutes, is_active")
    .eq("business_id", businessId)
    .order("name");

  const { count: waitingCount } = await supabase
    .from("queue_entries")
    .select("id", { count: "exact", head: true })
    .eq("business_id", businessId)
    .eq("status", "WAITING");

  const canManage = role === "owner" || role === "manager";
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const publicUrl = `${appUrl}/queue/${business.slug}`;

  return (
    <div>
      <Link
        href="/dashboard"
        className="text-sm font-medium text-ink-muted hover:text-ink"
      >
        ← All businesses
      </Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{business.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {business.category ?? "Service business"} · your role:{" "}
            <span className="font-semibold capitalize">{role}</span>
          </p>
        </div>
        {canManage && (
          <QueueToggle businessId={businessId} queueOpen={business.queue_open} />
        )}
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-sm text-ink-muted">Public queue link</p>
          <p className="mt-1 break-all font-mono text-sm">{publicUrl}</p>
          <Link
            href={`/queue/${business.slug}`}
            className="mt-3 inline-block rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-accent hover:text-accent"
          >
            Open public page →
          </Link>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-sm text-ink-muted">Waiting now</p>
          <p className="mt-1 text-3xl font-bold">{waitingCount ?? 0}</p>
          <Link
            href={`/dashboard/${businessId}/queue`}
            className="mt-3 inline-block rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            Open live queue →
          </Link>
        </div>
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="text-sm text-ink-muted">Queue status</p>
          <p
            className={`mt-1 text-3xl font-bold ${business.queue_open ? "text-success" : "text-danger"}`}
          >
            {business.queue_open ? "Open" : "Paused"}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <h2 className="font-semibold">Services ({services?.length ?? 0})</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Services power joining and wait estimates.
            {!canManage && " Only owners/managers can change them."}
          </p>
          <ServiceList
            businessId={businessId}
            services={services ?? []}
            canManage={canManage}
          />
        </div>
        {canManage ? (
          <div className="h-fit rounded-2xl border border-line bg-white p-6">
            <h2 className="font-semibold">Add a service</h2>
            <AddServiceForm businessId={businessId} />
          </div>
        ) : (
          <div className="h-fit rounded-2xl border border-line bg-white p-6 text-sm text-ink-muted">
            Staff can run the queue board (Phase 3). Service setup needs an
            owner or manager.
          </div>
        )}
      </div>
    </div>
  );
}
