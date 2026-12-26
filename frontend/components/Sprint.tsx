type Ticket = { name: string; prize: string; text: string };

/** The app sprint in words, beside the golden ticket it can win. */
export function Sprint({ heading, lead, text, note, ticket }: { heading: string; lead: string; text: string; note: string; ticket: Ticket }) {
  return (
    <section id="sprint" className="section" aria-labelledby="sprint-h">
      <div className="wrap front sprint">
        <div>
          <h2 id="sprint-h" className="title">
            {heading}
          </h2>
          <p className="lead">{lead}</p>
          <p>{text}</p>
          <p className="muted">{note}</p>
        </div>
        {/* The shadow and tilt sit outside the ticket, whose mask would cut them off. */}
        <div className="ticket-tilt">
          <div className="ticket">
            <h3>{ticket.name}</h3>
            <p className="ticket-prize">{ticket.prize}</p>
            <p>{ticket.text}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
