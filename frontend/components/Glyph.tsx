/**
 * Small line drawings for the challenge tracks. Decorative only: they carry no information, so
 * they are hidden from assistive technology. They pick up the tile's colour through currentColor.
 */
const PATHS: React.ReactNode[] = [
  // Circuit: three wires, two gates and a control dot.
  <g key="circuit">
    <path d="M6 20h22M52 20h22M6 40h14M60 40h14M6 60h22M52 60h22M40 28v24" />
    <rect x="28" y="12" width="24" height="16" rx="3" />
    <rect x="20" y="32" width="40" height="16" rx="3" />
    <circle cx="40" cy="60" r="4" fill="currentColor" />
    <circle cx="40" cy="52" r="0.01" />
  </g>,
  // Network: three layers of nodes.
  <g key="net">
    <path d="M16 20 40 14M16 20 40 40M16 40 40 14M16 40 40 40M16 40 40 66M16 60 40 40M16 60 40 66M40 14 64 28M40 40 64 28M40 40 64 52M40 66 64 52" />
    {[[16, 20], [16, 40], [16, 60], [40, 14], [40, 40], [40, 66], [64, 28], [64, 52]].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="4.5" fill="var(--tile-bg, #0b1210)" />
    ))}
  </g>,
  // Key: a ring and a toothed shaft.
  <g key="key">
    <circle cx="24" cy="40" r="14" />
    <circle cx="24" cy="40" r="4" />
    <path d="M38 40h34M60 40v12M68 40v8" />
  </g>,
  // Landscape: a curve with a marker in its lowest valley.
  <g key="land">
    <path d="M6 28c10 0 12 30 22 30s10-20 18-20 8 16 14 16 6-10 8-10" />
    <circle cx="28" cy="58" r="5" fill="currentColor" />
    <path d="M6 70h68" />
  </g>,
];

export function Glyph({ index }: { index: number }) {
  return (
    <svg
      viewBox="0 0 80 80"
      className="glyph"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[index % PATHS.length]}
    </svg>
  );
}
