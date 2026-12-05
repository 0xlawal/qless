import type { Metadata } from "next";
import LoginForm from "./login-form";

export const metadata: Metadata = {
  title: "Business sign in",
  description:
    "Sign in to your Qless account to manage your business queue, staff, and appointments.",
  robots: { index: false, follow: false },
};

export default function LoginPage() {
  return <LoginForm />;
}
