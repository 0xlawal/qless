export const dynamic = "force-dynamic";

export default async function PublicQueuePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <h1 className="text-2xl font-bold">{slug}</h1>
      <p className="mt-2 text-ink-muted">
        Public join page (Phase 4). Customers will pick a service and get a
        ticket here.
      </p>
    </div>
  );
}
