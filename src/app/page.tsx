import Link from "next/link";
import { redirect } from "next/navigation";
import { Front } from "@/components/simple/front";
import { bigButton } from "@/components/simple/classes";
import { List, Row } from "@/components/simple/ui";
import { getSessionUser } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

export default async function Home() {
  if (await getSessionUser()) redirect("/today");
  return (
    <Front title="Bible Tracker" note="See what to read each day, check it off, and keep up with friends.">
      <div className="space-y-2">
        <Link href="/request-account" className={bigButton}>Get started</Link>
        <Link href="/login" className={cn(bigButton, "bg-transparent text-primary")}>I have an account</Link>
      </div>
      <List title="Look around">
        <Row label="Reading plans" href="/resources" />
        <Row label="Build your own plan" href="/plan" />
        <Row label="Where the group is today" href="/challenge" />
      </List>
    </Front>
  );
}
