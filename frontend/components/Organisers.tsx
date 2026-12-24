import { Quark } from "./Quark";
import "./organisers.css";

export type Organiser = { role: string; name: string; photo?: string };

/** "Dr. R. Thilagavathy" gives "T": the first letter of the longest word that isn't the title. */
export function initial(name: string): string {
  const words = name.replace(/\bDr\.?/g, "").split(/[\s.]+/);
  return words.reduce((a, b) => (b.length > a.length ? b : a), "").charAt(0);
}

export function Organisers({ people }: { people: Organiser[] }) {
  return (
    <section className="team" aria-labelledby="team-h">
      <h2 id="team-h">The people behind it</h2>
      <ul>
        {people.map((p) => (
          <li key={p.name}>
            <div className="team-frame">
              {p.photo ? (
                <img src={p.photo} alt={p.name} width={480} height={560} loading="lazy" />
              ) : (
                <span className="team-initial" aria-hidden="true">
                  {initial(p.name)}
                </span>
              )}
            </div>
            <span className="team-quark">
              <Quark />
            </span>
            <p className="team-name">{p.name}</p>
            <p className="team-role">{p.role}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
