import { Relic } from "./Relic";
import { Sigil } from "./Sigil";

// Each track is a house with its own hall, colour and relic.
const HOUSES = [
  { house: "House of the Compass", relic: "compass" },
  { house: "House of the Book", relic: "books" },
  { house: "House of the Vault", relic: "chest" },
  { house: "House of the Hour", relic: "watch" },
];

export function Tracks({ heading, tracks }: { heading: string; tracks: { name: string; text: string }[] }) {
  return (
    <section id="tracks" className="section" aria-labelledby="tracks-h">
      <div className="wrap front">
        <h2 id="tracks-h" className="title">
          {heading}
        </h2>
        <ul className="houses">
          {tracks.map((t, i) => {
            const n = i % HOUSES.length;
            return (
              <li key={t.name} style={{ backgroundImage: `url(/magic/house${n + 1}.webp)` }}>
                <Sigil n={n} />
                <Relic name={HOUSES[n].relic} />
                <p className="house">{HOUSES[n].house}</p>
                <h3>{t.name}</h3>
                <p>{t.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
