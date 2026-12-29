import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";
import { LoadError } from "@/components/load-error";
import { KeptPlanSync } from "@/components/plan/kept-plan";
import { AccountSync } from "@/components/account-sync";
import { MiniAppSignIn } from "@/components/mini-app-sign-in";
import { BeamsBackground } from "@/components/beams-background";
import { CustomColorProvider } from "@/components/custom-color-provider";
import { Shell } from "@/components/simple/shell";
import { Toaster } from "@/components/ui/sonner";
import { PlansProvider } from "@/components/plans-provider";
import { loadPlans } from "@/lib/plan/store";

export const metadata: Metadata = {
  metadataBase: new URL("https://bible.mncoleman.com"),
  title: {
    default: "Bible Tracker",
    template: "%s | Bible Tracker",
  },
  description: "Bible reading plans, resources and a reading tracker.",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: "/apple-icon.png",
  },
  // No title or description here, so each page's own are used.
  openGraph: {
    siteName: "Bible Tracker",
    type: "website",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Bible Tracker" }],
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bible Tracker",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// The plans can change at any time, so no page is built ahead with old ones.
export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const plans = await loadPlans().catch((e: Error) => {
    console.error("[plans] load failed", e.message);
    return null;
  });
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <PlansProvider plans={plans}>
            <CustomColorProvider />
            <BeamsBackground />
            <Shell>
              <LoadError />
              {children}
            </Shell>
            <MiniAppSignIn />
            <AccountSync />
            <KeptPlanSync />
            <Toaster duration={2000} position="top-center" />
            </PlansProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
