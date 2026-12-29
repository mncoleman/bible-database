import type { Metadata } from "next";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import { PlanOptions } from "@/components/challenge-status";
import { JoinButton } from "@/components/join-button";
import { SuggestResource } from "@/components/suggest-resource";
import { Card } from "@/components/ui/card";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = {
  title: "Resources",
  description: "Bible reading plans and tools for The Bible Reading Challenge.",
};
export const dynamic = "force-dynamic";

/** Pictures are copies in public/resources, because the page can't load any
 *  from other sites. */
const EXTERNAL: { name: string; about: string; href: string; image: string }[] = [
  {
    name: "Power Read the Bible in 60 days",
    about: "Jeff Anderson's plan, in the YouVersion Bible app",
    href: "https://www.bible.com/en/reading-plans/12221",
    image: "power-read",
  },
  {
    name: "Jeff Anderson's reading plans",
    about: "More free plans and guides",
    href: "https://jeffandersonauthor.com/power-read-resources/",
    image: "jeff-anderson",
  },
  {
    name: "One year, straight through",
    about: "Blue Letter Bible, PDF",
    href: "https://www.blueletterbible.org/assets-v3/pdf/dbrp/1Yr_CanonicalPlan.pdf",
    image: "blue-letter-bible",
  },
  {
    name: "One year, chronological",
    about: "Blue Letter Bible, PDF",
    href: "https://www.blueletterbible.org/assets-v3/pdf/dbrp/1Yr_ChronologicalPlan.pdf",
    image: "blue-letter-bible",
  },
  {
    name: "All Blue Letter Bible plans",
    about: "Every daily reading plan they offer",
    href: "https://www.blueletterbible.org/dailyreading/",
    image: "blue-letter-bible",
  },
  {
    name: "MyBibleLog",
    about: "Reading tracker",
    href: "https://www.mybiblelog.com/",
    image: "mybiblelog",
  },
  {
    name: "Bible Reading Plan Generator",
    about: "Builds a plan to export to a spreadsheet or calendar",
    href: "https://biblereadingplangenerator.com/?start=2027-01-01&total=60&format=calendar&order=traditional&daysofweek=1,2,3,4,5,6,7&books=OT,NT&lang=en&logic=words",
    image: "plan-generator",
  },
];

export default function ResourcesPage() {
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-balance">The Bible Reading Challenge</h1>
        <JoinButton variant="outline" />
      </div>

      <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
        <section className="space-y-3">
          <h2 className="flex min-h-8 items-center text-xl font-semibold">Group Plans</h2>
          <PlanOptions />
        </section>

        <section className="space-y-3">
          <div className="flex min-h-8 items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">External Resources</h2>
            <SuggestResource siteKey={turnstileSiteKey()} />
          </div>
          <Card className="overflow-hidden py-0">
            <ul className="divide-y divide-foreground/10">
              {EXTERNAL.map((r) => (
                <li key={r.href}>
                  <a
                    href={r.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-4 px-4 py-3 outline-none transition-colors hover:bg-foreground/5 focus-visible:bg-foreground/10"
                  >
                    <Image
                      src={`/resources/${r.image}.png`}
                      alt=""
                      width={44}
                      height={44}
                      unoptimized
                      className="h-11 w-11 shrink-0 rounded-lg border border-foreground/10 bg-white object-contain"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{r.name}</span>
                      <span className="block text-sm text-muted-foreground">{r.about}</span>
                    </span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>
    </div>
  );
}
