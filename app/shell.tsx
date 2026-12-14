"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ThemeProvider, useTheme } from "next-themes";
export function Shell() {
  return (
    <ThemeProvider defaultTheme="light">
      <Header />
    </ThemeProvider>
  );
}
function Header() {
  const { theme, setTheme } = useTheme();
  const [mounted, ready] = useState(false);
  useEffect(() => {
    queueMicrotask(() => ready(true));
  }, []);
  const path = usePathname(),
    [status, set] = useState("Checking");
  useEffect(() => {
    function check() {
      fetch("/api/health")
        .then((r) => r.json())
        .then((d) =>
          set(d.state === "cold" ? "On demand" : d.state || "Offline"),
        )
        .catch(() => set("Offline"));
    }
    check();
    const timer = setInterval(check, 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <header>
      <nav>
        <Link className="logo" href="/">
          attentionlab.
        </Link>
        <div className="row">
          {["heads", "explore", "studio", "learn"].map((p, i) => (
            <Link
              key={p}
              aria-current={path === "/" + p ? "page" : undefined}
              href={"/" + p}
            >
              {["Discover", "Explore", "Studio", "Learn"][i]}
            </Link>
          ))}
        </div>
        <small className="push">DistilGPT2 · {status}</small>
        <select
          aria-label="Theme"
          value={mounted ? theme : "light"}
          onChange={(e) => setTheme(e.target.value)}
        >
          <option value="light">Light</option>
          <option value="dark">Dark</option>
          <option value="system">System</option>
        </select>
      </nav>
    </header>
  );
}
