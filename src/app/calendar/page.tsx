import { redirect } from "next/navigation";

/** Now part of /metrics. */
export default function MovedPage() {
  redirect("/metrics");
}
