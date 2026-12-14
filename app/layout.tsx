import "./globals.css";
import "@fontsource-variable/dm-sans/index.css";
import { Shell } from "./shell";
export const metadata = {
  title: "attentionlab. — Discover attention patterns",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Shell />
        <main>{children}</main>
      </body>
    </html>
  );
}
