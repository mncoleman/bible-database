import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { ChallengeNow } from "@/components/challenge-status";
import { JoinButton } from "@/components/join-button";
import { PublicForm } from "@/components/public-form";
import { TrackerButtons } from "@/components/tracker-buttons";
import { Textarea } from "@/components/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Resources",
  description: "Bible reading plans and tools for The Bible Reading Challenge.",
};
export const dynamic = "force-dynamic";

type Resource = {
  name: string;
  about: string;
  /** How it differs from the tracker on this site. */
  differences?: { label: string; text: string }[];
  links: { label: string; href: string }[];
};

const PLANS: Resource[] = [
  {
    name: "Power Read the Bible in 60 days",
    about:
      "Jeff Anderson has several free reading plans, and this is one of them. You can follow it in the YouVersion Bible app.",
    links: [
      { label: "Open in YouVersion", href: "https://www.bible.com/en/reading-plans/12221" },
      { label: "Jeff's website", href: "https://jeffandersonauthor.com/power-read-resources/" },
    ],
  },
  {
    name: "One year, straight through",
    about: "Blue Letter Bible's canonical plan, from Genesis to Revelation in order.",
    links: [
      { label: "PDF", href: "https://www.blueletterbible.org/assets-v3/pdf/dbrp/1Yr_CanonicalPlan.pdf" },
    ],
  },
  {
    name: "One year, chronological",
    about: "Blue Letter Bible's plan that follows the order events took place.",
    links: [
      { label: "PDF", href: "https://www.blueletterbible.org/assets-v3/pdf/dbrp/1Yr_ChronologicalPlan.pdf" },
    ],
  },
  {
    name: "More from Blue Letter Bible",
    about: "All of their daily reading plans in one place.",
    links: [{ label: "See the plans", href: "https://www.blueletterbible.org/dailyreading/" }],
  },
];

const TRACKER: { name: string; about: string }[] = [
  {
    name: "Follow a plan",
    about:
      "Save a plan and the Today page shows that day's chapters. Tap to mark them read. If you fall behind, it can spread what's left over the days you have.",
  },
  {
    name: "Log anything you read",
    about: "Add any chapters or verses, whether or not they're in your plan, or tick off chapters you've already read.",
  },
  {
    name: "See your progress",
    about: "How much of the Bible you've read, book by book, on a calendar and in charts, and whether you're ahead or behind.",
  },
  {
    name: "Keep it anywhere",
    about: "Your plan and reading log are saved to your account, so they're the same on your phone and computer.",
  },
];

const TOOLS: Resource[] = [
  {
    name: "MyBibleLog",
    about:
      "A tracker made by someone else. Like the one on this site, it logs the verses you read and shows how far through the Bible you are.",
    differences: [
      {
        label: "Only in MyBibleLog",
        text: "Notes on what you read, a daily reminder email, and an Android app that works offline.",
      },
      {
        label: "Only on this site",
        text: "A reading plan that tells you what to read each day, the group's schedule, and the Bible text itself.",
      },
      {
        label: "Switching",
        text: "Export your reading log from MyBibleLog, then import the file here under Settings. Notes don't come across.",
      },
    ],
    links: [{ label: "Open MyBibleLog", href: "https://www.mybiblelog.com/" }],
  },
  {
    name: "Bible Reading Plan Generator",
    about:
      "Builds a plan with a long list of options, and exports it to a spreadsheet or calendar.",
    links: [
      {
        label: "Open the generator",
        href: "https://biblereadingplangenerator.com/?start=2027-01-01&total=60&format=calendar&order=traditional&daysofweek=1,2,3,4,5,6,7&books=OT,NT&lang=en&logic=words",
      },
    ],
  },
];

function ResourceList({ items }: { items: Resource[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((r) => (
        <Card key={r.name} className={r.differences && "sm:col-span-2 lg:col-span-3"}>
          <CardContent className="flex h-full flex-col gap-2">
            <h4 className="font-semibold">{r.name}</h4>
            <p className="text-sm text-muted-foreground">{r.about}</p>
            {r.differences && (
              <dl className="grid gap-x-6 gap-y-3 pt-2 text-sm sm:grid-cols-3">
                {r.differences.map((d) => (
                  <div key={d.label}>
                    <dt className="font-medium">{d.label}</dt>
                    <dd className="text-muted-foreground">{d.text}</dd>
                  </div>
                ))}
              </dl>
            )}
            <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-2">
              {r.links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="relative z-10 inline-flex items-center gap-1.5 py-1 text-sm font-medium underline-offset-4 hover:underline"
                >
                  {l.label}
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                </a>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function ResourcesPage() {
  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight text-balance">The Bible Reading Challenge</h1>
        <p className="max-w-prose text-muted-foreground">
          Welcome! This group started at the beginning of 2025 and reads
          through the Bible on five plans: 60 days, 90 days, 120 days, half a year, and a full year.
          Pick the one that fits you and join at the next start, or build your own.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button asChild>
            <Link href="/plan">Build a reading plan</Link>
          </Button>
          <JoinButton variant="outline" />
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Where the group is today</h2>
          <Link
            href="/challenge"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-medium underline-offset-4 hover:underline"
          >
            Full year <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <ChallengeNow />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">The tracker on this site</h2>
        <Card>
          <CardContent className="space-y-6">
            <p className="max-w-prose text-sm text-muted-foreground">
              This site has its own reading tracker. You need an account to use it.
              If you&apos;re in the Telegram group, sign in with Telegram and you get one right away.
              Otherwise, request one with your email. You&apos;ll get a sign-in link once it&apos;s approved.
            </p>
            <dl className="grid gap-x-8 gap-y-5 text-sm sm:grid-cols-2 lg:grid-cols-4">
              {TRACKER.map((t) => (
                <div key={t.name} className="space-y-1">
                  <dt className="font-semibold">{t.name}</dt>
                  <dd className="text-muted-foreground">{t.about}</dd>
                </div>
              ))}
            </dl>
            <div className="relative z-10 flex flex-wrap gap-3">
              <TrackerButtons />
            </div>
          </CardContent>
        </Card>
      </section>

      <section className="space-y-6">
        <h2 className="text-xl font-semibold">Other resources</h2>
        <div className="space-y-3">
          <h3 className="font-medium text-muted-foreground">Reading plans</h3>
          <ResourceList items={PLANS} />
        </div>
        <div className="space-y-3">
          <h3 className="font-medium text-muted-foreground">Tools</h3>
          <ResourceList items={TOOLS} />
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Suggest a resource</h2>
        <Card>
          <CardContent>
            <PublicForm
              siteKey={turnstileSiteKey()}
              action="/api/suggestions"
              submitLabel="Send suggestion"
              done={<p className="font-medium">Thank you! Your suggestion was sent.</p>}
            >
              <div className="grid gap-2">
                <Label htmlFor="text">What do you recommend?</Label>
                <Textarea id="text" name="text" required maxLength={1500} placeholder="A name or link, and why you like it" />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="suggest-name">
                  Your name <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input id="suggest-name" name="name" maxLength={80} autoComplete="name" />
              </div>
            </PublicForm>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
