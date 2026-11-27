import Link from "next/link";
import { requireMembership } from "@/lib/auth";
import { getStaffAppointments } from "./actions";
import { AppointmentsBoard } from "./board";

export default async function AppointmentsPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  await requireMembership(businessId);
  const list = await getStaffAppointments(businessId);

  return (
    <div>
      <Link
        href={`/dashboard/${businessId}`}
        className="text-sm font-medium text-ink-muted hover:text-ink"
      >
        ← Business overview
      </Link>
      <h1 className="mt-2 text-2xl font-bold">
        Appointments ({list.length})
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        Upcoming bookings for the next 7 days. Customers book from your
        public queue page.
      </p>
      <div className="mt-6 max-w-2xl">
        <AppointmentsBoard businessId={businessId} initial={list} />
      </div>
    </div>
  );
}
