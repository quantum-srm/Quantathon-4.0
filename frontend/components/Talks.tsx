import type { CSSProperties } from "react";

/** The conversations on offer, one board each along the pier. */
export function Talks({ heading, note, items }: { heading: string; note: string; items: { format: string; topic: string }[] }) {
  return (
    <section id="talks" className="place" data-place="pier" style={{ "--n": items.length } as CSSProperties} aria-labelledby="talks-h">
      <ul role="list">
        {items.map((t, i) => (
          <li key={t.format} className="hung">
            {i === 0 && (
              <>
                <h2 id="talks-h">{heading}</h2>
                <p className="hung-note">{note}</p>
              </>
            )}
            <p className="hung-over">{t.format}</p>
            <h3>{t.topic}</h3>
          </li>
        ))}
      </ul>
    </section>
  );
}
