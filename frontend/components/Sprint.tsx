import type { CSSProperties } from "react";

type Ticket = { name: string; prize: string; text: string };

/** The app sprint, and beside it the golden ticket it can win, on the gallery's end wall. */
export function Sprint({ heading, lead, text, note, ticket }: { heading: string; lead: string; text: string; note: string; ticket: Ticket }) {
  return (
    <section id="sprint" className="place" data-place="gallery" style={{ "--n": 2 } as CSSProperties} aria-labelledby="sprint-h">
      <div className="hung" data-end>
        <h2 id="sprint-h">{heading}</h2>
        <p>
          <b>{lead}</b>
        </p>
        <p>{text}</p>
        <p className="hung-note">{note}</p>
      </div>
      <div className="hung gold" data-end>
        <h3>{ticket.name}</h3>
        <p>
          <b>{ticket.prize}</b>
        </p>
        <p>{ticket.text}</p>
      </div>
    </section>
  );
}
