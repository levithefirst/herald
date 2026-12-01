/**
 * The Herald mark: a door left ajar with a round seal in the gap (from public/brand/herald-icon.svg). Two colours:
 * the door in currentColor, the seal in var(--seal), both inherited into the sprite (public/brand/mark-sprite.svg).
 * A sprite instead of inline paths, because /receipts sends its header and footer twice (HTML and RSC payload).
 */
export function Mark({ size = 28, className = "", title }: { size?: number; className?: string; title?: string; id?: string }) {
  return (
    <svg width={size} height={size} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <use href="/brand/mark-sprite.svg#m" />
    </svg>
  );
}
