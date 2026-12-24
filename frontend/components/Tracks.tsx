// One drawing per subject: a circuit, a hybrid network, a lock, a curve with its minimum.
const DIAGRAMS = [
  "M2 14H22 M38 14H78 M2 36H50 M22 6h16v16H22z M58 14v22 M50 36a8 8 0 1 0 16 0a8 8 0 1 0-16 0 M58 28v16",
  "M15 13L36 10 M15 14L36 22 M15 36L36 26 M15 37L36 40 M45 10L66 24 M45 25H66 M45 40L66 27 M6 13a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M6 37a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M36 8a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M36 25a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M36 42a5 5 0 1 0 10 0a5 5 0 1 0-10 0 M66 25a5 5 0 1 0 10 0a5 5 0 1 0-10 0",
  "M24 22h32v24H24z M30 22V15a10 10 0 0 1 20 0v7 M40 31v7",
  "M2 6C14 6 14 34 24 34S34 20 42 20S52 44 60 44S70 10 78 6 M60 44v.1",
];

export function Tracks({ heading, tracks }: { heading: string; tracks: { name: string; text: string }[] }) {
  return (
    <section id="tracks" className="wrap section" aria-labelledby="tracks-h">
      <h2 id="tracks-h" className="title">
        {heading}
      </h2>
      <ul className="track-list">
        {tracks.map((t, i) => (
          <li key={t.name}>
            <div className="track-art">
              <svg viewBox="0 0 80 50" aria-hidden="true" focusable="false">
                <path d={DIAGRAMS[i % DIAGRAMS.length]} pathLength={1} />
              </svg>
            </div>
            <h3>{t.name}</h3>
            <p>{t.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
