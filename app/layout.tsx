import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { MotionConfig } from "motion/react";
import { AuthProvider } from "@/lib/useAuth";
import { Keep27Provider } from "@/lib/useKeep27Store";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const appUrl =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: "keep27",
  title: {
    default: "keep27 — Keep the days you actually lived.",
    template: "%s · keep27",
  },
  description:
    "A minimalist, mobile-first PWA for daily journaling, voice reflections, 1-tap wins, goal keeping, and weekly flip-card recaps.",
  manifest: "/manifest.json",
  openGraph: {
    type: "website",
    siteName: "keep27",
    title: "keep27 — Keep the days you actually lived.",
    description:
      "Minimalist daily journal, voice reflections, 1-tap wins, goal keeping, and flip-card recaps.",
    url: "/",
    images: [
      {
        url: "/api/og",
        width: 1200,
        height: 630,
        alt: "keep27 — Minimalist Daily Journal, Voice Notes, Wins & Recaps",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "keep27 — Keep the days you actually lived.",
    description:
      "Minimalist daily journal, voice reflections, 1-tap wins, goal keeping, and flip-card recaps.",
    images: ["/api/og"],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "keep27",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#FAFAFA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="bg-[#FAFAFA] text-[#111111] antialiased">
        <MotionConfig reducedMotion="user">
          <PwaRegistrar>
            <AuthProvider>
              <Keep27Provider>
                <ToastProvider>{children}</ToastProvider>
              </Keep27Provider>
            </AuthProvider>
          </PwaRegistrar>
        </MotionConfig>
      </body>
    </html>
  );
}
