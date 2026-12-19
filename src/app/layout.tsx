import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Bebas_Neue, Inter } from "next/font/google";
import { BottomNav } from "@/components/bottom-nav";
import { ViewAsBanner } from "@/components/view-as";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const bebas = Bebas_Neue({ variable: "--font-bebas", weight: "400", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Gentlemen Hackers", template: "%s · Gentlemen Hackers" },
  description: "Club hub and live tournament scoring for the Gentlemen Hackers Golf Club.",
  appleWebApp: { capable: true, title: "GHGC", statusBarStyle: "black-translucent" },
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
        {/* iOS 26 Safari ignores theme-color and tints the status bar area from a
            fixed element touching the top edge (falling back to the cream body,
            which shows as a pale fade over the navy header). This navy strip
            gives it the header color and keeps scrolled content out from under
            the clock in the installed app. */}
        <div aria-hidden className="status-bar-fill" />
        <div className="mx-auto flex min-h-dvh max-w-md flex-col">
          <main className="min-w-0 flex-1 overflow-x-clip pb-24">{children}</main>
          <Suspense>
            <BottomNav />
          </Suspense>
          <ViewAsBanner />
        </div>
      </body>
    </html>
  );
}
