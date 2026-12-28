import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";
import { LoadError } from "@/components/load-error";
import { AccountSync } from "@/components/account-sync";
import { MiniAppSignIn } from "@/components/mini-app-sign-in";
import { Guide } from "@/components/guide";
import { Nav } from "@/components/nav";
import { Toaster } from "@/components/ui/sonner";
import { CustomColorProvider } from "@/components/custom-color-provider";
import { BeamsBackground } from "@/components/beams-background";
import { ReaderLinks } from "@/components/read/reader-links";
import { PageTransition } from "@/components/page-transition";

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
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal: React.ReactNode;
}>) {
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
            <CustomColorProvider />
            <BeamsBackground />
            <Nav />
            <main className="container max-w-screen-xl mx-auto px-4 py-6 pb-20 lg:pb-6">
              <LoadError />
              <PageTransition>{children}</PageTransition>
            </main>
            <ReaderLinks />
            {modal}
            <MiniAppSignIn />
            <AccountSync />
            <Guide />
            <Toaster duration={2000} />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
