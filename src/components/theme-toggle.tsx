"use client";

import { useEffect, useState } from "react";

const KEY = "qless-theme";

export function ThemeToggle() {
  // Deterministic initial value so server and client render the same HTML.
  // The stored/OS preference is adopted after mount (see effect below).
  const [theme, setTheme] = useState<"light" | "dark">("light");

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY);
    const initial =
      stored === "dark" || stored === "light"
        ? stored
        : window.matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light";
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  function toggle() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    window.localStorage.setItem(KEY, next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      suppressHydrationWarning
      aria-label={
        theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
      }
      className="rounded-lg border border-line px-3 py-1.5 font-medium hover:border-accent hover:text-accent"
    >
      {theme === "dark" ? "Light" : "Dark"}
    </button>
  );
}
