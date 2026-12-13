import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { StoreHydrator } from "@/components/shell/store-hydrator";
import { APPLE_TOUCH_ICON } from "@/lib/apple-touch-icon";
import "./globals.css";

// Inter stands in for Helvetica Now Display until the licence is sorted.
// To swap: load the licensed files with next/font/local using the same variable.
const brand = Inter({
  variable: "--font-brand",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "Liva", template: "%s · Liva" },
  description: "Plan your day, keep your goals moving, and ship your content.",
  icons: {
    icon: [
      { url: "/brand/liva-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/liva-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    // inlined: the icon file sits behind Vercel login, which iPhone can't get past
    apple: { url: APPLE_TOUCH_ICON, sizes: "180x180", type: "image/png" },
  },
  // "Add to Home Screen" on iPhone opens Liva full screen, like an app
  appleWebApp: { capable: true, title: "Liva", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // draw under the notch and home bar; the app pads itself with safe-area insets
  viewportFit: "cover",
  themeColor: "#f5f5f7",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${brand.variable} h-full`}>
      <body className="min-h-full bg-canvas text-fg">
        <StoreHydrator>{children}</StoreHydrator>
      </body>
    </html>
  );
}
