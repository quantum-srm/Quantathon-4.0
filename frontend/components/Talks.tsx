/** The conversations on offer, set like a playbill: the kind of session, then its question. */
export function Talks({ heading, note, items }: { heading: string; note: string; items: { format: string; topic: string }[] }) {
  return (
    <section id="talks" className="section talks" aria-labelledby="talks-h">
      <div className="wrap front">
        <h2 id="talks-h" className="title">
          {heading}
        </h2>
        <p>{note}</p>
        <dl className="bill">
          {items.map((t) => (
            <div key={t.format}>
              <dt>{t.format}</dt>
              <dd>{t.topic}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
