import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

const withSerwist = withSerwistInit({
  swSrc: "src/app/sw.ts",
  swDest: "public/sw.js",
  cacheOnNavigation: true,
  // Left for when they're needed: the PDF and chart libraries (the two biggest
  // files) and scripts only very old browsers load.
  exclude: [/\.map$/, /^manifest.*\.js$/, /chunks\/(framework|main|polyfills)-/],
  maximumFileSizeToCacheInBytes: 300_000,
  // Everything in public but the pictures for the admin's Versions page.
  globPublicPatterns: ["*", "resources/**/*"],
  disable: process.env.NODE_ENV === "development",
});

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  turbopack: {},
  // The reader opens these with fs, which the standalone build can't see.
  outputFileTracingIncludes: {
    "/read/**": ["./data/bible/**/*"],
    "/api/bible/**": ["./data/bible/**/*"],
  },
  experimental: {
    // How long a menu page fetched ahead stays ready, in seconds (nav.tsx).
    staleTimes: { static: 1800 },
    optimizePackageImports: [
      "lucide-react",
      "date-fns",
      "radix-ui",
      "@tanstack/react-query",
      "recharts",
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // challenges.cloudflare.com is Turnstile, the bot check on public forms.
              "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
              "frame-src https://challenges.cloudflare.com",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self'",
              // oauth.telegram.org is for signing in inside Telegram's own browser.
              "connect-src 'self' https://oauth.telegram.org",
              "worker-src 'self'",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
