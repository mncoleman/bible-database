export const USERNAME = /^[a-z][a-z0-9_]{2,19}$/;
export const USERNAME_RULE = "Use 3 to 20 letters, numbers or underscores, starting with a letter.";

/** A starting point made from someone's name. Never from their email or
 *  Telegram username, which other people aren't shown. */
export function usernameFrom(name: string): string {
  const slug = name
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .replace(/^[0-9]+/, "")
    .slice(0, 16);
  return slug.length < 3 ? "reader" : slug;
}
