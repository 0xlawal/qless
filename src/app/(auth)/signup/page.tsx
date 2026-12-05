import type { Metadata } from "next";
import SignupForm from "./signup-form";

export const metadata: Metadata = {
  title: "Create your business account",
  description:
    "Create a free Qless account for your business. No card required — set up your first queue in minutes.",
  robots: { index: false, follow: false },
};

export default function SignupPage() {
  return <SignupForm />;
}
