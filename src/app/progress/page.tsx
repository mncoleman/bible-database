import { redirect } from "next/navigation";

/** Progress is part of Metrics now. Kept for old links. */
export default function ProgressPage() {
  redirect("/metrics");
}
