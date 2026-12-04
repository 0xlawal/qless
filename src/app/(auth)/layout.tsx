import Link from "next/link";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-base px-6 py-12">
      <Link
        href="/"
        className="mb-8 text-2xl font-bold tracking-tight text-ink"
      >
        Qless<span className="text-accent">.</span>
      </Link>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-8">
        {children}
      </div>
    </div>
  );
}
