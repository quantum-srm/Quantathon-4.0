import type { CSSProperties } from "react";

import { Catch } from "./Catch";

type Ticket = { name: string; prize: string; text: string };

/**
 * The app sprint, at the end of the pier, and then the flying field: the golden ticket hanging over
 * it, and a small game. Sheets marked `data-at` hang somewhere else than the rest of their section.
 * `--n` counts the sheets, and two more for the flight between the two places.
 */
export function Sprint({ heading, lead, text, note, ticket }: { heading: string; lead: string; text: string; note: string; ticket: Ticket }) {
  return (
    <section id="sprint" className="place" data-place="pier" style={{ "--n": 5 } as CSSProperties} aria-labelledby="sprint-h">
      <div className="hung" data-end>
        <h2 id="sprint-h">{heading}</h2>
        <p>
          <b>{lead}</b>
        </p>
        <p>{text}</p>
        <p className="hung-note">{note}</p>
      </div>
      <div className="hung gold" data-at="field">
        <h3>{ticket.name}</h3>
        <p>
          <b>{ticket.prize}</b>
        </p>
        <p>{ticket.text}</p>
      </div>
      <Catch />
    </section>
  );
}
