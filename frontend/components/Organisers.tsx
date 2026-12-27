import type { CSSProperties } from "react";

export type Organiser = { role: string; name: string; photo?: string };

/** The organisers' names, and their portraits once photos exist, on the library's end wall. */
export function Organisers({ people }: { people: Organiser[] }) {
  return (
    <section className="place" data-place="library" style={{ "--n": 1 } as CSSProperties} aria-labelledby="team-h">
      <div className="hung people" data-end>
        <h2 id="team-h">The people behind it</h2>
        <ul role="list">
          {people.map((p) => (
            <li key={p.name}>
              {p.photo && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.photo} alt="" width={96} height={120} loading="lazy" />
              )}
              <p>
                <b>{p.name}</b>
                {p.role}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
