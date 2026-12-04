import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const siteUrl =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ??
  "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Qless — Join the queue. Know your place.",
    template: "%s · Qless",
  },
  description:
    "Qless is digital queue and appointment management for small service businesses. Customers scan a code, join from their phone, and watch their position update live.",
  applicationName: "Qless",
  icons: { icon: "/icon.svg" },
  openGraph: {
    type: "website",
    siteName: "Qless",
    title: "Qless — Join the queue. Know your place.",
    description:
      "Customers scan a code, join from their phone, and watch their position update live. Staff run the whole queue from one dashboard.",
  },
  twitter: {
    card: "summary",
    title: "Qless — Join the queue. Know your place.",
    description:
      "Digital queue and appointment management for small service businesses.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
