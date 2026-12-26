"use client";

import { useState } from "react";

/**
 * Two entangled candles: the Bell state (|00> + |11>)/√2, prepared by the circuit drawn beside them.
 * Each measurement is a fair coin toss for one candle, and the other always agrees with it.
 */
export function Entangle() {
  const [tally, setTally] = useState({ lit: 0, out: 0 });
  const [state, setState] = useState<"unknown" | "lit" | "out">("unknown");
  const [turn, setTurn] = useState(0);

  const measure = () => {
    const result = crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? "lit" : "out";
    setTally((t) => ({ ...t, [result]: t[result] + 1 }));
    setState(result);
    setTurn((n) => n + 1);
  };

  return (
    <section className="section entangle-section" aria-labelledby="entangle-h">
      <div className="wrap front entangle">
        <div className="entangle-words">
          <h2 id="entangle-h" className="title">
            Two entangled candles
          </h2>
          <p>
            Measure them and you find both lit or both out, with equal chance. Neither is decided until you look, yet they always match. No spell needed: this is
            the Bell state, and one Hadamard gate and one CNOT make it.
          </p>
          <BellCircuit />
        </div>
        <div key={turn} className={`pair ${state}`} aria-hidden="true">
          <i />
          <svg viewBox="0 0 300 80">
            <path d="M0 40C50-10 100-10 150 40S250 90 300 40" />
            <path d="M0 40C50 90 100 90 150 40S250-10 300 40" />
          </svg>
          <i />
        </div>
        <div className="entangle-controls">
          <button type="button" className="btn" onClick={measure}>
            {turn ? "Prepare and measure again" : "Measure the candles"}
          </button>
          <p className="entangle-result" role="status">
            {state === "unknown" ? "Not measured yet." : state === "lit" ? "You measured 11: both lit." : "You measured 00: both out."}
          </p>
          <dl className="tally">
            <div>
              <dt>Both lit</dt>
              <dd>{tally.lit}</dd>
            </div>
            <div>
              <dt>Both out</dt>
              <dd>{tally.out}</dd>
            </div>
            <div>
              <dt>Mismatched</dt>
              <dd>0</dd>
            </div>
          </dl>
          <p className="muted">A simulation of an ideal pair, run in your browser.</p>
        </div>
      </div>
    </section>
  );
}

function BellCircuit() {
  return (
    <svg className="circuit" viewBox="0 0 420 130" role="img" aria-label="Circuit: a Hadamard gate on the first qubit, then a CNOT onto the second, then both are measured">
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M48 35H340M48 95H340M210 35V109" />
        <circle cx="210" cy="95" r="14" />
        <rect x="100" y="13" width="44" height="44" rx="3" className="gate" />
        <rect x="340" y="13" width="44" height="44" rx="3" className="gate" />
        <rect x="340" y="73" width="44" height="44" rx="3" className="gate" />
        <path d="M349 44a13 13 0 0 1 26 0M362 44l9-17M349 104a13 13 0 0 1 26 0M362 104l9-17" />
      </g>
      <circle cx="210" cy="35" r="6" fill="currentColor" />
      <g fill="currentColor" fontSize="21" textAnchor="middle">
        <text x="24" y="42">|0⟩</text>
        <text x="24" y="102">|0⟩</text>
        <text x="122" y="43">H</text>
      </g>
    </svg>
  );
}
