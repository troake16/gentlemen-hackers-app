import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import { QueueSender } from "@/components/queue-sender";
import { ViewAsBanner } from "@/components/view-as";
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
      <body className="min-h-full font-sans">
        {/* iOS 26+ ignores theme-color. It paints the status bar in the color of a
            full-width, opaque, fixed element at the top of the page (taller than
            about 10px), and otherwise draws a pale blur over the header. This
            navy strip is that element. */}
        <div aria-hidden className="status-bar-fill" />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col">
          <main className="min-w-0 flex-1 overflow-x-clip pb-24">{children}</main>
          <Suspense>
            <BottomNav />
          </Suspense>
          <ViewAsBanner />
          <QueueSender />
        </div>
      </body>
    </html>
  );
}
