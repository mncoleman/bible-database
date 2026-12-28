import type { Metadata, Viewport } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { QueryProvider } from "@/components/query-provider";
import { LoadError } from "@/components/load-error";
import { AccountSync } from "@/components/account-sync";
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
    default: "Bible Resources and Tracker",
    template: "%s | Bible Resources and Tracker",
  },
  description: "Bible reading plans, resources and a reading tracker.",
  manifest: "/manifest.json",
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "Bible Resources and Tracker",
    description: "Bible reading plans, resources and a reading tracker.",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bible Resources and Tracker",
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
            <AccountSync />
            <Guide />
            <Toaster duration={2000} />
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
