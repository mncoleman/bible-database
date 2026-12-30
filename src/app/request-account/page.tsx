import type { Metadata } from "next";
import Link from "next/link";
import { KeptPlanNote } from "@/components/plan/kept-plan";
import { PublicForm } from "@/components/public-form";
import { Textarea } from "@/components/textarea";
import { TelegramButton } from "@/components/telegram-button";
import { Front, Or } from "@/components/simple/front";
import { bigButton, field } from "@/components/simple/classes";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = { title: "Get started" };
export const dynamic = "force-dynamic";

export default function RequestAccountPage() {
  return (
    <Front title="Get started" note="In the Bible Reading Challenge group? Telegram signs you in right away.">
      <TelegramButton main className={bigButton}>Continue with Telegram</TelegramButton>
      <Or>or ask for an account</Or>
      <PublicForm
        siteKey={turnstileSiteKey()}
        action="/api/account-requests"
        submitLabel="Send request"
        done={
          <div className="space-y-1 text-center">
            <p className="text-lg font-semibold">Your request was sent</p>
            <p className="text-muted-foreground">Once it&apos;s approved, you&apos;ll get an email with a link to sign in.</p>
          </div>
        }
      >
        <KeptPlanNote field />
        <div className="grid gap-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" name="name" autoComplete="name" required maxLength={80} className={field} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} className={field} />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="message">
            Message <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Textarea id="message" name="message" maxLength={1000} className="rounded-xl bg-(--glass-bg) px-4 py-3 text-base" />
        </div>
      </PublicForm>
      <p className="text-center text-sm text-muted-foreground">Someone approves each request, then you get an email.</p>
      <Link href="/login" className={cn(bigButton, "bg-transparent text-primary")}>I have an account</Link>
    </Front>
  );
}
