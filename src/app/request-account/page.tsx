import type { Metadata } from "next";
import Link from "next/link";
import { PublicForm } from "@/components/public-form";
import { Textarea } from "@/components/textarea";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata: Metadata = { title: "Request an account" };
export const dynamic = "force-dynamic";

export default function RequestAccountPage() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-2xl" role="heading" aria-level={1}>
            Request an account
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            With an account you can log what you read and follow a plan day by day.
          </p>
        </CardHeader>
        <CardContent>
          <div className="mb-6 space-y-2">
            <Button variant="outline" className="w-full" asChild>
              <a href="/api/auth/telegram/start" rel="nofollow">
                Continue with Telegram
              </a>
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              If you&apos;re in the Bible Reading Challenge group, this gives you an account right away.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <div className="flex-1 border-t" />
              <span className="text-xs text-muted-foreground">or request one by email</span>
              <div className="flex-1 border-t" />
            </div>
          </div>
          <PublicForm
            siteKey={turnstileSiteKey()}
            action="/api/account-requests"
            submitLabel="Send request"
            done={
              <div className="space-y-2">
                <p className="font-medium">Your request was sent.</p>
                <p className="text-sm text-muted-foreground">
                  Once Matthew approves it, you&apos;ll get an email with a link to sign in.
                </p>
              </div>
            }
          >
            <div className="grid gap-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" autoComplete="name" required maxLength={80} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" autoComplete="email" required maxLength={254} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="message">
                Message <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Textarea id="message" name="message" maxLength={1000} placeholder="How do we know each other?" />
            </div>
          </PublicForm>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link href="/login" className="text-foreground underline underline-offset-4">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
