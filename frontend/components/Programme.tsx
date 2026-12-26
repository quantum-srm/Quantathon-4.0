import type { CSSProperties } from "react";

import { Prop, Scene } from "./Scene";

/** The days as rising steps, with the candelabra standing on the first. On a phone they stack in order. */
export function Programme({ heading, days }: { heading: string; days: { day: string; name: string; text: string }[] }) {
  return (
    <section id="programme" className="section" aria-labelledby="schedule-h">
      <Scene name="corridor" />
      <div className="wrap front">
        <h2 id="schedule-h" className="title">
          {heading}
        </h2>
        <div className="days">
          <Prop name="candelabra" />
          <ol className="day-list" role="list">
            {days.map((d, i) => (
              <li key={d.day} style={{ "--step": i } as CSSProperties}>
                <p className="day-label">{d.day}</p>
                <h3>{d.name}</h3>
                <p className="day-text">{d.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
