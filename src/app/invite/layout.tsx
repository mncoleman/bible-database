import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "You're invited",
  robots: { index: false },
  referrer: "no-referrer",
};

export default function InviteLayout({ children }: { children: React.ReactNode }) {
  return children;
}
