import { splitDayLabel } from "@/frontend/format";

import { Prop, Scene } from "./Scene";

export function Programme({ heading, days }: { heading: string; days: { time: string; title: string; note?: string }[] }) {
  return (
    <section id="programme" className="section" aria-labelledby="schedule-h">
      <Scene name="corridor" />
      <div className="wrap front">
        <h2 id="schedule-h" className="title">
          {heading}
        </h2>
        <div className="days">
          <Prop name="candelabra" />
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
        </div>
      </div>
    </section>
  );
}
