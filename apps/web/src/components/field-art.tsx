/**
 * Code-drawn American football field graphics (no third-party imagery, no licensing questions).
 */

/** Decorative full-bleed field pattern for hero sections. */
export function FieldPattern({ className = "" }: { className?: string }) {
  const lines = Array.from({ length: 11 }, (_, index) => index);
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} viewBox="0 0 1200 520" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="turf" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0%" stopColor="#0f3b2e" />
          <stop offset="100%" stopColor="#0a2a22" />
        </linearGradient>
        <linearGradient id="fade" x1="0" x2="1">
          <stop offset="0%" stopColor="#131520" stopOpacity="1" />
          <stop offset="55%" stopColor="#131520" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#131520" stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <rect width="1200" height="520" fill="url(#turf)" />
      {lines.map((index) => <rect key={`band-${index}`} x={100 + index * 100} y="0" width="50" height="520" fill="#ffffff" opacity="0.025" />)}
      {lines.map((index) => <line key={`yard-${index}`} x1={100 + index * 100} x2={100 + index * 100} y1="0" y2="520" stroke="#ffffff" strokeOpacity="0.16" strokeWidth="2" />)}
      {Array.from({ length: 50 }, (_, index) => <g key={`hash-${index}`} stroke="#ffffff" strokeOpacity="0.14" strokeWidth="2"><line x1={100 + index * 20} x2={100 + index * 20} y1="190" y2="202" /><line x1={100 + index * 20} x2={100 + index * 20} y1="318" y2="330" /></g>)}
      {[10, 20, 30, 40, 50, 40, 30, 20, 10].map((yard, index) => <text key={`num-${index}`} x={200 + index * 100} y="470" fill="#ffffff" fillOpacity="0.14" fontSize="44" fontWeight="700" textAnchor="middle" fontFamily="var(--font-display), sans-serif">{yard}</text>)}
      <rect x="0" y="0" width="100" height="520" fill="#3e7dd5" opacity="0.18" />
      <rect x="1100" y="0" width="100" height="520" fill="#3e7dd5" opacity="0.18" />
      <rect width="1200" height="520" fill="url(#fade)" />
    </svg>
  );
}

/**
 * Compact field with ball position for live game cards and the game center.
 * `yardLine` is the distance from the home team's goal line (0–100); `possession` picks the arrow direction.
 */
export function MiniField({ yardLine, distance, possession, homeAbbr, awayAbbr, className = "" }: {
  yardLine: number | null;
  distance?: number | null;
  possession?: "home" | "away" | null;
  homeAbbr: string;
  awayAbbr: string;
  className?: string;
}) {
  const x = (yard: number) => 30 + (Math.min(100, Math.max(0, yard)) / 100) * 340;
  const ball = yardLine === null ? null : x(yardLine);
  const direction = possession === "home" ? 1 : -1;
  const target = ball !== null && distance ? x((yardLine ?? 0) + direction * distance) : null;
  return (
    <svg viewBox="0 0 400 90" className={`w-full ${className}`} role="img" aria-label={ball === null ? "Field position unavailable" : `Ball on the ${yardLine} from the ${homeAbbr} goal line`}>
      <rect x="0" y="0" width="400" height="90" rx="10" fill="#0f3b2e" />
      <rect x="0" y="0" width="30" height="90" rx="10" fill="#3e7dd5" opacity="0.55" />
      <rect x="370" y="0" width="30" height="90" rx="10" fill="#6366f1" opacity="0.55" />
      <text x="15" y="49" fill="#fff" fontSize="10" fontWeight="700" textAnchor="middle" transform="rotate(-90 15 45)">{homeAbbr}</text>
      <text x="385" y="49" fill="#fff" fontSize="10" fontWeight="700" textAnchor="middle" transform="rotate(90 385 45)">{awayAbbr}</text>
      {Array.from({ length: 9 }, (_, index) => <line key={index} x1={x((index + 1) * 10)} x2={x((index + 1) * 10)} y1="6" y2="84" stroke="#fff" strokeOpacity={index === 4 ? 0.5 : 0.22} />)}
      {target !== null && ball !== null ? <rect x={Math.min(ball, target)} y="10" width={Math.abs(target - ball)} height="70" fill="#facc15" opacity="0.25" /> : null}
      {target !== null ? <line x1={target} x2={target} y1="6" y2="84" stroke="#facc15" strokeWidth="2" /> : null}
      {ball !== null ? <><line x1={ball} x2={ball} y1="6" y2="84" stroke="#60a5fa" strokeWidth="2.5" /><ellipse cx={ball} cy="45" rx="7" ry="4.5" fill="#8b4513" stroke="#fff" strokeWidth="1" /></> : null}
    </svg>
  );
}
