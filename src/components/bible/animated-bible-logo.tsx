const LEFT = "M32 17C26 11.5 17 10 7.5 11.2A2 2 0 0 0 6 13.2V46a2 2 0 0 0 2.2 2C17 47 26 48.4 32 53.5Z";
const RIGHT = "M32 17C38 11.5 47 10 56.5 11.2A2 2 0 0 1 58 13.2V46a2 2 0 0 1-2.2 2C47 47 38 48.4 32 53.5Z";
/** The three lines on each page, in the colors of the icons. */
const LINES = [
  { left: "M13 20.5Q19 20.5 25 23", right: "M51 20.5Q45 20.5 39 23", color: "stroke-yellow-600 dark:stroke-yellow-400" },
  { left: "M13 28.5Q19 28.5 25 31", right: "M51 28.5Q45 28.5 39 31", color: "stroke-blue-600 dark:stroke-blue-400" },
  { left: "M13 36.5Q17 36.5 21 38", right: "M51 36.5Q47 36.5 43 38", color: "stroke-green-600 dark:stroke-green-400" },
];

/** The open book: an outline like the menu icons, with a page that turns. The
 *  same drawing is in public/ as icon.svg, the app icons and og.png. */
export function AnimatedBibleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="4 8 56 48" className={className} role="img" aria-label="Bible Logo" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={LEFT} className="stroke-foreground" strokeWidth="3.4" />
      <path d={RIGHT} className="stroke-foreground" strokeWidth="3.4" />
      {LINES.map((l) => (
        <g key={l.left} className={l.color} strokeWidth="3.2">
          <path d={l.left} />
          <path d={l.right} />
        </g>
      ))}
      <g className="bible-page-flip">
        <path d={RIGHT} className="fill-background stroke-foreground" strokeWidth="2.6" />
        {LINES.map((l) => <path key={l.right} d={l.right} className={l.color} strokeWidth="3.2" />)}
      </g>
    </svg>
  );
}
