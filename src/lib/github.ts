import "server-only";

const REPO = "mncoleman/bible-database";

/** Files an issue in this app's repo and returns its address. The repo is
 *  public: never pass anything that says who someone is. */
export async function createIssue(title: string, body: string, labels: string[]): Promise<string> {
  const token = process.env.GITHUB_ISSUES_TOKEN;
  if (!token) throw new Error("GITHUB_ISSUES_TOKEN is missing");
  const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
      "User-Agent": "bible-tracker",
    },
    body: JSON.stringify({ title, body, labels }),
    signal: AbortSignal.timeout(10_000),
  });
  const json = (await res.json().catch(() => null)) as { html_url?: string; message?: string } | null;
  if (!res.ok || !json?.html_url) throw new Error(`GitHub said ${res.status}: ${json?.message ?? "no answer"}`);
  return json.html_url;
}
