"use client";

import { useState } from "react";
import QRCode from "react-qr-code";

export function QrCard({ url, businessName }: { url: string; businessName: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
    <div className="rounded-2xl border border-line bg-surface p-6 text-center print:hidden">
      <h2 className="font-semibold">Shop QR code</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Print this — customers scan to join {businessName}&apos;s queue.
      </p>
      <div className="mx-auto mt-4 w-fit rounded-xl border border-line bg-surface p-3">
        <QRCode value={url} size={180} />
      </div>
      <p className="mt-3 break-all font-mono text-xs text-ink-muted">{url}</p>
      <div className="mt-4 flex justify-center gap-2">
        <button
          onClick={copy}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-accent hover:text-accent"
        >
          {copied ? "Copied!" : "Copy link"}
        </button>
        <button
          onClick={() => window.print()}
          className="rounded-lg border border-line px-3 py-1.5 text-xs font-semibold hover:border-accent hover:text-accent"
        >
          Print
        </button>
      </div>
    </div>
    {/* Print-only sheet: QR code alone */}
    <div id="qr-print-sheet" className="hidden text-center print:block">
      <h1 className="text-2xl font-bold text-black">{businessName}</h1>
      <p className="mt-1 text-sm text-black">Scan to join the queue</p>
      <div className="mx-auto mt-6 w-fit">
        <QRCode value={url} size={320} />
      </div>
      <p className="mt-6 break-all font-mono text-xs text-black">{url}</p>
    </div>
    </>
  );
}
