import type { CSSProperties } from "react";

type Step = { date: string; title: string; text?: string };

/** The dates from registration to the final, one at every turn of the stair tower. */
export function Rounds({ heading, note, steps, reminder }: { heading: string; note: string; steps: Step[]; reminder: string }) {
  return (
    <section id="rounds" className="place" data-place="tower" style={{ "--n": steps.length } as CSSProperties} aria-labelledby="rounds-h">
      <ol role="list">
        {steps.map((s, i) => (
          <li key={s.date} className="hung">
            {i === 0 && (
              <>
                <h2 id="rounds-h">{heading}</h2>
                <p className="hung-note">{note}</p>
              </>
            )}
            <p className="hung-over">{s.date}</p>
            <h3>{s.title}</h3>
            {s.text && <p>{s.text}</p>}
            {i === steps.length - 1 && <p className="hung-note">{reminder}</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}
