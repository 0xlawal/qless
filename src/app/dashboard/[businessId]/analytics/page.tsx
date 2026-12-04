import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMembership } from "@/lib/auth";
import { getAnalytics } from "./actions";
import { AnalyticsCharts } from "./charts";
import { BackLink } from "@/components/back-link";

export default async function AnalyticsPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  await requireMembership(businessId);
  const data = await getAnalytics(businessId);
  if (!data) notFound();

  const empty =
    data.totals.served === 0 &&
    data.totals.cancelled === 0 &&
    data.totals.skipped === 0;

  return (
    <div>
      <BackLink href={`/dashboard/${businessId}`}>
        Business overview
      </BackLink>
      <h1 className="mt-2 text-2xl font-bold">Analytics</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Served, waiting and cancelled visits from the last 14 days.
      </p>

      <div className="mt-6">
        {empty ? (
          <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
            <p className="font-semibold">No data yet</p>
            <p className="mt-1 text-sm text-ink-muted">
              Serve a few customers from the{" "}
              <Link
                href={`/dashboard/${businessId}/queue`}
                className="font-medium text-accent"
              >
                live queue
              </Link>{" "}
              and charts will appear here.
            </p>
          </div>
        ) : (
          <AnalyticsCharts data={data} />
        )}
      </div>
    </div>
  );
}
