import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import { QueueSender } from "@/components/queue-sender";
import { ScrollManager } from "@/components/scroll-manager";
import { ViewAsBanner } from "@/components/view-as";
import { APP_SCROLL_ID } from "@/lib/app-scroll";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bebas = Bebas_Neue({ variable: "--font-bebas", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Gentlemen Hackers", template: "%s · Gentlemen Hackers" },
  description: "Club hub and live tournament scoring for the Gentlemen Hackers Golf Club.",
  // No statusBarStyle: since iOS 26, "black-translucent" makes the Home Screen app
  // blur and fade the top of the page under the clock, whatever the page does.
  appleWebApp: { capable: true, title: "GHGC" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#1b2a5c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${bebas.variable} h-full antialiased`}>
      <body className="flex h-dvh flex-col overflow-hidden font-sans">
        {/* iOS 26+ ignores theme-color. It paints the status bar in the color of a
            full-width, opaque, fixed element at the top of the page (taller than
            about 10px), and otherwise draws a pale blur over the header. This
            navy strip is that element. */}
        <div aria-hidden className="status-bar-fill" />
        {/* Only this area scrolls, never the page. The tab bar sits below it in normal
            flow instead of position: fixed, because iOS 26+ can lose track of fixed
            elements in the installed app and scroll them away with the page
            (WebKit bug 297779). */}
        <main id={APP_SCROLL_ID} className="min-h-0 flex-1 overflow-y-auto overscroll-y-none">
          <div className="mx-auto max-w-md overflow-x-clip pb-6">{children}</div>
        </main>
        <Suspense>
          <BottomNav />
          <ScrollManager />
        </Suspense>
        <ViewAsBanner />
        <QueueSender />
      </body>
    </html>
  );
}
