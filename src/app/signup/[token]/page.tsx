import Link from "next/link";
import { Front } from "@/components/simple/front";
import { bigButton } from "@/components/simple/classes";
import { db } from "@/lib/db";
import { SignupForm } from "./signup-form";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export default async function SignupPage({ params }: Props) {
  const { token } = await params;

  const { rows } = await db.query<{
    token: string;
    email: string | null;
    expires_at: string | null;
    used_at: string | null;
  }>(
    "select token, email, expires_at, used_at from invites where token = $1",
    [token]
  );
  const invite = rows[0];

  if (!invite) {
    return (
      <Front title="Invalid invite" note="This invite link is not recognized. Ask the admin for a new one.">
        <Link href="/login" className={bigButton}>Sign in</Link>
      </Front>
    );
  }

  if (invite.used_at) {
    return (
      <Front title="Invite already used" note="This invite has already been redeemed. If you already have an account, sign in instead.">
        <Link href="/login" className={bigButton}>Sign in</Link>
      </Front>
    );
  }

  if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
    return (
      <Front title="Invite expired" note="This invite has expired. Ask the admin for a new one.">
        <Link href="/login" className={bigButton}>Sign in</Link>
      </Front>
    );
  }

  return (
    <SignupForm
      token={token}
      lockedEmail={invite.email}
    />
  );
}
