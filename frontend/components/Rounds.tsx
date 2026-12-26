import type { CSSProperties } from "react";

type Step = { date: string; title: string; text?: string };

/** The dates from registration to the final, strung along one road. The list is in date order, whichever side a date hangs on. */
export function Rounds({ heading, note, steps, reminder }: { heading: string; note: string; steps: Step[]; reminder: string }) {
  return (
    <section id="rounds" className="section rounds" aria-labelledby="rounds-h">
      <div className="wrap front">
        <h2 id="rounds-h" className="title">
          {heading}
        </h2>
        <p>{note}</p>
        <ol className="road" role="list">
          {steps.map((s, i) => (
            <li key={s.date} style={{ "--n": i + 1 } as CSSProperties}>
              <p className="road-date">{s.date}</p>
              <h3>{s.title}</h3>
              {s.text && <p>{s.text}</p>}
            </li>
          ))}
        </ol>
        <p className="road-reminder">{reminder}</p>
      </div>
    </section>
  );
}
