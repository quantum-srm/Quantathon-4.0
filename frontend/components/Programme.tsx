import { splitDayLabel } from "@/frontend/format";

export function Programme({ heading, days }: { heading: string; days: { time: string; title: string; note?: string }[] }) {
  return (
    <section id="programme" className="wrap section" aria-labelledby="schedule-h">
      <h2 id="schedule-h" className="title">
        {heading}
      </h2>
      <ol className="day-list">
        {days.map((s, i) => {
          const day = splitDayLabel(s.time);
          return (
            <li key={i}>
              {day && (
                <p className="day-date">
                  {day.num} {day.month}
                </p>
              )}
              <p className="day-label">{day ? day.label : s.time}</p>
              <p className="day-title">
                {s.title}
                {s.note && <small>{s.note}</small>}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
