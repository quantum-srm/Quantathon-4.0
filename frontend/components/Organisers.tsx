import { Scene } from "./Scene";

export type Organiser = { role: string; name: string; photo?: string };

/** "Dr. R. Thilagavathy" gives "T": the first letter of the longest word that isn't the title. */
export function initial(name: string): string {
  const words = name.replace(/\bDr\.?/g, "").split(/[\s.]+/);
  return words.reduce((a, b) => (b.length > a.length ? b : a), "").charAt(0);
}

/** Portraits in gold frames once photos exist; until then, engraved name plates rather than empty frames. */
export function Organisers({ people }: { people: Organiser[] }) {
  const framed = people.some((p) => p.photo);
  return (
    <section className="section" aria-labelledby="team-h">
      <Scene name="wall" />
      <div className="wrap front">
        <h2 id="team-h" className="title">
          The people behind it
        </h2>
        <ul className={framed ? "portraits" : "plates"}>
          {people.map((p) => (
            <li key={p.name}>
              {framed && (
                <div className="frame">
                  {p.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.photo} alt={p.name} width={480} height={600} loading="lazy" />
                  ) : (
                    <span aria-hidden="true">{initial(p.name)}</span>
                  )}
              </div>
              )}
              <p className="plate">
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
