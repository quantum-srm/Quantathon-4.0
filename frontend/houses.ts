import { useSyncExternalStore } from "react";

import { TRACKS, type Track } from "@/backend/payload";

/**
 * The four houses, one for each track, in the order of `TRACKS`. The names and signs are the same in
 * the castle, on the cards and in the registration form.
 *
 * `ideas` and `terms` are starting points to read up on, not challenges set by the organisers.
 */
export const HOUSES: { track: Track; house: string; room: string; ideas: string[]; terms: string[] }[] = [
  {
    track: TRACKS[0],
    house: "House of the Compass",
    room: "The tower room",
    ideas: [
      "Search with Grover's algorithm, then count what the circuit really costs to run.",
      "Simulate a small molecule or a simple magnet.",
      "Take a known circuit and make it shorter, or tougher against noise.",
    ],
    terms: ["Superposition", "Interference", "Oracles"],
  },
  {
    track: TRACKS[1],
    house: "House of the Book",
    room: "The library",
    ideas: [
      "Train a variational circuit to sort a small data set.",
      "Compare a quantum kernel with a classical one, fairly.",
      "Use a classical model to tune a quantum circuit.",
    ],
    terms: ["Variational circuits", "Quantum kernels", "Barren plateaus"],
  },
  {
    track: TRACKS[2],
    house: "House of the Vault",
    room: "The vault under the lake",
    ideas: [
      "Simulate BB84 key exchange and catch an eavesdropper.",
      "Move an app's key exchange to a post-quantum standard such as ML-KEM.",
      "Show on small numbers why Shor's algorithm threatens RSA.",
    ],
    terms: ["Lattices", "Key distribution", "Digital signatures"],
  },
  {
    track: TRACKS[3],
    house: "House of the Hour",
    room: "The clock room",
    ideas: [
      "Plan a timetable or a delivery route with QAOA.",
      "Turn a scheduling puzzle into a QUBO.",
      "Test your result against a good classical solver.",
    ],
    terms: ["QAOA", "Annealing", "Energy landscapes"],
  },
];

// The chosen house is shared by the castle and the registration form.
let chosen: number | null = null;
const listeners = new Set<() => void>();

export function chooseHouse(house: number | null) {
  if (house === chosen) return;
  chosen = house;
  for (const tell of listeners) tell();
}

export function useHouse(): number | null {
  return useSyncExternalStore(
    (tell) => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => chosen,
    () => null,
  );
}
