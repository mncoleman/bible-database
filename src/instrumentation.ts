// Runs once when the server starts. The scheduler lives inside the app process,
// so posts go out without n8n or cron. WORKFLOWS_ENABLED keeps local copies of
// the app from ever posting to the real chats.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  if (process.env.WORKFLOWS_ENABLED !== "1") return;
  const { startScheduler } = await import("@/lib/workflows/run");
  startScheduler();
}
