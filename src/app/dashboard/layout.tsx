import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/theme-toggle";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  return (
    <div className="min-h-screen bg-base">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <Link href="/dashboard" className="text-lg font-bold tracking-tight">
            Qless<span className="text-accent">.</span>
            <span className="ml-2 text-sm font-normal text-ink-muted">
              dashboard
            </span>
          </Link>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-ink-muted sm:inline">
              {user.email}
            </span>
            <ThemeToggle />
          <form action={signOut}>
              <button
                type="submit"
                className="rounded-lg border border-line px-3 py-1.5 font-medium hover:border-danger hover:text-danger"
              >
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
