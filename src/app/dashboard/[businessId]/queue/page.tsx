import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth";
import { getQueueSnapshot } from "./actions";
import { QueueBoard } from "./queue-board";

export default async function QueuePage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  await requireMembership(businessId);
  const snap = await getQueueSnapshot(businessId);
  if (!snap?.business) notFound();

  return (
    <div>
      <Link
        href={`/dashboard/${businessId}`}
        className="text-sm font-medium text-ink-muted hover:text-ink"
      >
        ← {snap.business.name}
      </Link>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Live queue</h1>
          <p className="mt-1 font-mono text-xs text-ink-muted">
            Public: /queue/{snap.business.slug} ·{" "}
            {snap.business.queue_open ? "accepting joins" : "PAUSED"}
          </p>
        </div>
        <div className="flex gap-4 text-center">
          <div className="rounded-xl border border-line bg-surface px-4 py-2">
            <p className="text-xl font-bold">{snap.stats.waiting}</p>
            <p className="text-xs text-ink-muted">waiting</p>
          </div>
          <div className="rounded-xl border border-line bg-surface px-4 py-2">
            <p className="text-xl font-bold">{snap.stats.servedToday}</p>
            <p className="text-xs text-ink-muted">served today</p>
          </div>
          <div className="rounded-xl border border-line bg-surface px-4 py-2">
            <p className="text-xl font-bold">
              {snap.stats.avgWaitMin == null
                ? "—"
                : `~${snap.stats.avgWaitMin}m`}
            </p>
            <p className="text-xs text-ink-muted">avg wait</p>
          </div>
        </div>
      </div>

      <div className="mt-6">
        <QueueBoard businessId={businessId} initial={snap} />
      </div>
    </div>
  );
}
