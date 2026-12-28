/** A page on this site to go to after signing in, or null. Browsers drop tabs
 *  and line breaks, so "/<tab>/other.site" would leave: plain characters only. */
export const safeNext = (v: string | null) => (v && /^\/(?![/\\])[\x21-\x7e]*$/.test(v) ? v : null);
