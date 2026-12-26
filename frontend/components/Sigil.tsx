/** The quantum idea behind each track, drawn as a small gold sign. Decorative. */
const SIGNS = [
  // Algorithms: a circuit with a Hadamard gate and a CNOT
  <>
    <path d="M4 22H20M44 22H92M4 58H92M66 22V66" />
    <rect x="20" y="10" width="24" height="24" rx="2" />
    <path d="M27 16V28M37 16V28M27 22H37" />
    <circle cx="66" cy="58" r="8" />
    <circle cx="66" cy="22" r="3.5" fill="currentColor" />
  </>,
  // AI: a layered network whose middle layer is qubits
  <>
    <path d="M14 20L48 12M14 20L48 40M14 20L48 68M14 60L48 12M14 60L48 40M14 60L48 68M48 12L82 40M48 40H82M48 68L82 40" />
    {[[14, 20], [14, 60], [48, 12], [48, 40], [48, 68], [82, 40]].map(([x, y]) => (
      <circle key={`${x}-${y}`} cx={x} cy={y} r="6" className="solid" />
    ))}
  </>,
  // Cryptography: a lattice, the maths behind most post-quantum schemes, with a short vector
  <>
    {[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => <circle key={`${r}${c}`} cx={12 + c * 20 + r * 5} cy={10 + r * 20} r="2.2" fill="currentColor" />))}
    <path d="M37 30L62 50M62 50L53 49M62 50L58 42" />
  </>,
  // Optimisation: tunnelling through a barrier to the lowest valley
  <>
    <path d="M4 14C12 62 26 62 34 40S48 10 56 40 74 92 92 14" />
    <path d="M27 50H64" strokeDasharray="4 4" />
    <circle cx="21" cy="47" r="4.5" fill="currentColor" />
  </>,
];

export function Sigil({ n }: { n: number }) {
  return (
    <svg className="sigil" viewBox="0 0 96 80" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {SIGNS[n % SIGNS.length]}
    </svg>
  );
}

/** A qubit drawn as a constellation: the Bloch sphere, with its state as a bright arrow. Decorative. */
export function BlochStars() {
  return (
    <svg className="bloch" viewBox="0 0 240 280" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="120" cy="140" r="92" strokeWidth="1.4" />
      <ellipse cx="120" cy="140" rx="92" ry="27" strokeDasharray="3 5" />
      <ellipse cx="120" cy="140" rx="34" ry="92" strokeDasharray="3 5" />
      <path d="M120 48V232" strokeDasharray="3 5" />
      <path d="M120 140L176 82M176 82L161 86M176 82L173 97" strokeWidth="2.6" />
      <g fill="#fff6dc" stroke="none">
        {[[120, 48, 4.5], [120, 232, 4.5], [28, 140, 3], [212, 140, 3], [120, 140, 3], [176, 82, 5], [55, 75, 2.4], [185, 205, 2.4], [55, 205, 2.4]].map(([x, y, r]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <g fill="currentColor" stroke="none" fontSize="20" textAnchor="middle">
        <text x="120" y="34">|0⟩</text>
        <text x="120" y="262">|1⟩</text>
        <text x="200" y="78">|ψ⟩</text>
      </g>
    </svg>
  );
}
