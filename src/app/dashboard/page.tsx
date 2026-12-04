import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { CreateBusinessForm } from "./create-business-form";

export default async function DashboardPage() {
  const { user, supabase } = await requireUser();
  const { data: memberships } = await supabase
    .from("business_members")
    .select("role, businesses(id, name, slug, category, queue_open)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const businesses =
    memberships
      ?.map((m) => ({
        role: m.role as string,
        ...(m.businesses as unknown as {
          id: string;
          name: string;
          slug: string;
          category: string | null;
          queue_open: boolean;
        }),
      }))
      .filter((b) => b.id) ?? [];

  return (
    <div>
      <h1 className="text-2xl font-bold">Your businesses</h1>
      <p className="mt-1 text-sm text-ink-muted">
        Create a business to open its queue, then add services.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          {businesses.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-10 text-center">
              <p className="font-semibold">No businesses yet</p>
              <p className="mt-1 text-sm text-ink-muted">
                Create your first business to get a public queue link.
              </p>
            </div>
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {businesses.map((b) => (
                <li
                  key={b.id}
                  className="rounded-2xl border border-line bg-surface p-5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">{b.name}</p>
                      <p className="mt-0.5 font-mono text-xs text-ink-muted">
                        /queue/{b.slug}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                        b.queue_open
                          ? "bg-green-50 text-success"
                          : "bg-red-50 text-danger"
                      }`}
                    >
                      {b.queue_open ? "Open" : "Paused"}
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between">
                    <span className="text-xs capitalize text-ink-muted">
                      {b.role}
                      {b.category ? ` · ${b.category}` : ""}
                    </span>
                    <Link
                      href={`/dashboard/${b.id}`}
                      className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-[var(--color-base)] hover:opacity-90"
                    >
                      Manage
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="h-fit rounded-2xl border border-line bg-surface p-6">
          <h2 className="font-semibold">Create a business</h2>
          <p className="mt-1 text-sm text-ink-muted">
            You can add services right after.
          </p>
          <CreateBusinessForm />
        </div>
      </div>
    </div>
  );
}
