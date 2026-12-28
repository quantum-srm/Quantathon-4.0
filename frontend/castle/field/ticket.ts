import * as T from "three";
import { seeded } from "../kit";
import { painted } from "./cloth";

/** The golden ticket: its engraved face and the card it is cut from. */

/** Gold leaf over card, engraved: a double border, rays, and an atom so faint that words can lie on it. */
export function gilded(ratio: number): T.CanvasTexture {
  const [w, h] = [1024, Math.round(1024 * ratio)];
  return painted(w, h, (g) => {
    const sheen = g.createLinearGradient(0, 0, w, h);
    for (const [at, c] of [[0, "#d9a94c"], [0.28, "#f6dc93"], [0.52, "#e2b257"], [0.74, "#f8e2a0"], [1, "#cf9a3e"]] as const) sheen.addColorStop(at, c);
    g.fillStyle = sheen;
    g.fillRect(0, 0, w, h);
    g.save();
    g.translate(w / 2, h / 2);
    g.strokeStyle = "rgb(120 72 10 / .11)";
    g.lineWidth = 2;
    for (let i = 0; i < 90; i++) {
      g.rotate(Math.PI / 45);
      g.beginPath();
      g.moveTo(90, 0);
      g.lineTo(w, 0);
      g.stroke();
    }
    g.strokeStyle = "rgb(120 72 10 / .16)";
    g.lineWidth = 9;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(0, 0, h * 0.4, h * 0.15, (i * Math.PI) / 3 + 0.5, 0, 7);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = "rgb(110 62 8 / .75)";
    g.lineWidth = 7;
    g.strokeRect(26, 26, w - 52, h - 52);
    g.lineWidth = 2.5;
    g.strokeRect(40, 40, w - 80, h - 80);
    const rnd = seeded(5);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgb(${rnd() < 0.5 ? "255 246 205" : "120 74 16"} / ${rnd() * 0.13})`;
      g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 2);
    }
  });
}

/** A card with a bite out of each corner and a row of holes, as if torn from a book of them. */
export function card(w: number, h: number): T.BufferGeometry {
  const [x, y, r] = [w / 2 + 0.16, h / 2 + 0.16, 0.24];
  const s = new T.Shape();
  s.moveTo(-x + r, -y).lineTo(x - r, -y).absarc(x, -y, r, Math.PI, Math.PI / 2, true).lineTo(x, y - r);
  s.absarc(x, y, r, -Math.PI / 2, -Math.PI, true).lineTo(-x + r, y).absarc(-x, y, r, 0, -Math.PI / 2, true).lineTo(-x, -y + r).absarc(-x, -y, r, Math.PI / 2, 0, true);
  const g = new T.ExtrudeGeometry(s, { depth: 0.035, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.06);
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * x) + 0.5, p.getY(i) / (2 * y) + 0.5);
  return g;
}
