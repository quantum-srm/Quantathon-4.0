import type { CSSProperties } from "react";

export type Organiser = { role: string; name: string; photo?: string };

/** The organisers' names, and their portraits once photos exist, and the student team beside them on the library's end wall. */
export function Organisers({ people, team }: { people: Organiser[]; team: { leads: Organiser[]; core: Organiser[]; everyone: string } }) {
  return (
    <section className="place" data-place="library" style={{ "--n": 2 } as CSSProperties} aria-labelledby="team-h">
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
      <div className="hung people" data-end>
        <h3>The student team</h3>
        {[team.leads, team.core].map((group, i) => (
          <ul key={i} role="list" className={i ? undefined : "leads"}>
            {group.map((p) => (
              <li key={p.name}>
                <p>
                  <b>{p.name}</b>
                  {p.role}
                </p>
              </li>
            ))}
          </ul>
        ))}
        <p className="hung-note">{team.everyone}</p>
      </div>
    </section>
  );
}
