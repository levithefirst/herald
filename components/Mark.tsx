/** The Herald mark: a door left ajar with a round seal in the gap (from public/brand/herald-icon.svg). Two colours. */
export function Mark({ size = 28, className = "", title, id = "m" }: { size?: number; className?: string; title?: string; id?: string }) {
  const mask = `herald-gap-${id}`;
  return (
    <svg viewBox="152 175 900 900" width={size} height={size} className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="1254" height="1254">
        <rect width="1254" height="1254" fill="#fff" />
        <circle cx="729" cy="643" r="148" fill="#000" />
      </mask>
      <g mask={`url(#${mask})`} fill="currentColor">
        <path d="M296.0 282.0Q296.0 238.0 338.9 247.9L713.4 333.9Q727.0 337.0 727.0 351.0L727.0 904.0Q727.0 918.0 713.3 921.0L339.0 1002.6Q296.0 1012.0 296.0 968.0Z" />
        <path d="M778.0 349.0Q778.0 335.0 791.8 332.8L885.3 317.5Q907.0 314.0 907.0 336.0L907.0 930.0Q907.0 952.0 885.3 948.1L791.8 931.5Q778.0 929.0 778.0 915.0Z" />
      </g>
      <circle cx="729" cy="643" r="135" fill="var(--seal)" />
    </svg>
  );
}
