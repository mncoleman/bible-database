import "server-only";

/** Origin for links in emails and messages. Fixed by env rather than taken from
 *  request headers, so a forged Host can't put someone else's domain in them. */
export const siteOrigin = () =>
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://bible.mncoleman.com"
    : "http://localhost:3000");
