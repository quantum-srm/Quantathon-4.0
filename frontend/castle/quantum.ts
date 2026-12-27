import * as T from "three";
import { Mason, seeded, type Pt } from "./kit";
import type { Materials } from "./materials";

/**
 * The quantum half of the castle: circuits cut into the floors as runes, Bloch spheres, orbits, the
 * gold cooler of a quantum computer hung as a chandelier, and one instrument for each house.
 */

/** The light each house's instrument gives. */
export const HOUSE_GLOW = ["#ff6a4d", "#5aa8ff", "#3dffa8", "#ffc24a"];

const at3 = (a: number, r: number, y = 0): [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];

/** Glowing lines, and lines along which a pulse travels. `wire` and `glow` are the castle's own teal. */
export function quantumMaterials(): Materials {
  const wire = (colour: string) =>
    new T.ShaderMaterial({
      uniforms: { time: { value: 0 }, colour: { value: new T.Color(colour) } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      vertexShader: "varying vec2 at; void main(){ at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec2 at; uniform float time; uniform vec3 colour;
        void main(){
          float edge = 1. - pow(abs(at.y * 2. - 1.), 3.);
          float pulse = pow(fract(time * .16 - at.x * .055), 14.) * 5.;
          gl_FragColor = vec4(colour * (.85 + pulse) * edge, 1.);
        }`,
    });
  const glow = (colour: string, k: number) => new T.MeshBasicMaterial({ color: new T.Color(colour).multiplyScalar(k) });
  const shell = (colour: string) =>
    new T.ShaderMaterial({
      uniforms: { colour: { value: new T.Color(colour) } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: "varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }",
      fragmentShader: "varying vec3 n; varying vec3 v; uniform vec3 colour; void main(){ float f = pow(1. - abs(dot(normalize(n), normalize(v))), 2.6); gl_FragColor = vec4(colour * (f * .75 + .035), 1.); }",
    });
  return {
    wire: wire("#7ff5e4"),
    glow: glow("#7ff5e4", 2.2),
    shell: shell("#7ff5e4"),
    gold: new T.MeshStandardMaterial({ color: "#e8b054", metalness: 1, roughness: 0.22, envMapIntensity: 3 }),
    plates: new T.MeshStandardMaterial({ map: plates(), roughness: 0.8 }),
    ...Object.fromEntries(HOUSE_GLOW.flatMap((c, i) => [[`wire${i}`, wire(c)], [`glow${i}`, glow(c, 2.4)], [`thin${i}`, glow(c, 0.8)], [`shell${i}`, shell(c)]])),
  };
}

/** A line laid flat on the plane z, facing +z. Its texture runs in metres, so pulses keep one speed. */
export function trace(m: Mason, mat: string, pts: Pt[], w: number, z = 0, along = 0): number {
  for (let i = 0; i + 1 < pts.length; i++) {
    const [[ax, ay], [bx, by]] = [pts[i], pts[i + 1]];
    const len = Math.hypot(bx - ax, by - ay) || 1e-6;
    const [nx, ny] = [(-(by - ay) / len) * (w / 2), ((bx - ax) / len) * (w / 2)];
    m.quad(mat, [ax - nx, ay - ny, z], [bx - nx, by - ny, z], [bx + nx, by + ny, z], [ax + nx, ay + ny, z], [[along, 0], [along + len, 0], [along + len, 1], [along, 1]]);
    along += len;
  }
  return along;
}

/** Work on the floor as if it were a wall: x stays x, and y runs away along -z. */
export function onFloor(m: Mason, y: number, work: () => void) {
  m.with(new T.Matrix4().makeRotationX(-Math.PI / 2).setPosition(0, y, 0), work);
}

const arc = (r: number, a: number, b: number, n: number, cx = 0, cy = 0): Pt[] => Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos(a + ((b - a) * i) / n) * r, cy + Math.sin(a + ((b - a) * i) / n) * r]);
const LETTERS: Record<string, Pt[][]> = {
  H: [[[-0.22, -0.3], [-0.22, 0.3]], [[0.22, -0.3], [0.22, 0.3]], [[-0.22, 0], [0.22, 0]]],
  X: [[[-0.22, -0.3], [0.22, 0.3]], [[-0.22, 0.3], [0.22, -0.3]]],
  Z: [[[-0.22, 0.3], [0.22, 0.3], [-0.22, -0.3], [0.22, -0.3]]],
  Y: [[[-0.22, 0.3], [0, 0], [0.22, 0.3]], [[0, 0], [0, -0.3]]],
  T: [[[-0.24, 0.3], [0.24, 0.3]], [[0, 0.3], [0, -0.3]]],
  M: [arc(0.28, 0.25, Math.PI - 0.25, 10, 0, -0.18), [[0, -0.2], [0.2, 0.26]]],
  psi: [[[0, -0.36], [0, 0.36]], [[-0.24, 0.26], [-0.22, 0.02], [-0.1, -0.12], [0.1, -0.12], [0.22, 0.02], [0.24, 0.26]]],
  "0": [arc(1, 0, Math.PI * 2, 16).map(([a, b]): Pt => [a * 0.16, b * 0.27])],
  "1": [[[-0.1, 0.17], [0.02, 0.28], [0.02, -0.28]]],
};

/** A gate on a circuit: a square with its letter, `s` across, facing +z. */
export function gate(m: Mason, mat: string, letter: string, s: number, x: number, y: number, z = 0, spin = 0) {
  const [c, n] = [Math.cos(spin), Math.sin(spin)];
  const t = s * 0.055;
  const q = s / 2;
  trace(m, mat, [[x - q, y - q], [x + q, y - q], [x + q, y + q], [x - q, y + q], [x - q, y - q]], t, z);
  for (const stroke of LETTERS[letter]) trace(m, mat, stroke.map(([a, b]): Pt => [x + (a * c - b * n) * s, y + (a * n + b * c) * s]), t, z);
}

/** A state in Dirac's brackets: |0>, |1> or |psi>. */
export function ket(m: Mason, mat: string, letter: string, s: number, x: number, y: number, z = 0) {
  const t = s * 0.06;
  trace(m, mat, [[x - s * 0.42, y - s * 0.42], [x - s * 0.42, y + s * 0.42]], t, z);
  trace(m, mat, [[x + s * 0.3, y + s * 0.42], [x + s * 0.48, y], [x + s * 0.3, y - s * 0.42]], t, z);
  for (const stroke of LETTERS[letter]) trace(m, mat, stroke.map(([a, b]): Pt => [x - s * 0.04 + a * s, y + b * s]), t, z);
}

/** Control and target of a CNOT between two wires at y0 and y1. */
export function cnot(m: Mason, mat: string, x: number, y0: number, y1: number, r: number, z = 0) {
  trace(m, mat, arc(r * 0.18, 0, Math.PI * 2, 12, x, y0), r * 0.36, z);
  trace(m, mat, arc(r, 0, Math.PI * 2, 24, x, y1), r * 0.16, z);
  trace(m, mat, [[x, y0], [x, y1 + Math.sign(y1 - y0) * r]], r * 0.16, z);
  trace(m, mat, [[x - r, y1], [x + r, y1]], r * 0.16, z);
}

/** Two entangled wires running from x0 to x1 with gates set along them, facing +z. `spin` turns the letters to face whoever walks along it. */
export function circuit(m: Mason, mat: string, x0: number, x1: number, y: number, gap: number, s: number, set: [number, string, number?][], z = 0, spin = 0) {
  const lines = [y + gap / 2, y - gap / 2];
  lines.forEach((ly, k) => {
    // Leave the wire out where a gate stands on it.
    const stops = set.filter(([, g, on = 0]) => g !== "cx" && on === k).map(([t]) => x0 + (x1 - x0) * t).sort((a, b) => a - b);
    let from = x0;
    for (const c of [...stops, NaN]) {
      const to = Number.isNaN(c) ? x1 : c - s / 2;
      if (to > from) trace(m, mat, [[from, ly], [to, ly]], s * 0.055, z, from - x0);
      from = c + s / 2;
    }
  });
  for (const [t, g, on = 0] of set) {
    const x = x0 + (x1 - x0) * t;
    if (g === "cx") cnot(m, mat, x, lines[on], lines[1 - on], s * 0.32, z);
    else gate(m, mat, g, s, x, lines[on], z, spin);
  }
}

export type Moving = { group: T.Group; live(time: number): void };

/**
 * A Bloch sphere of radius r: gilt rings, the poles |0> and |1>, and a state that wanders over it.
 * `suffix` picks a house's glow, or the castle's own.
 */
export function blochSphere(materials: Materials, r: number, suffix: number | "" = ""): Moving {
  const m = new Mason();
  const line = Math.max(0.006, r * 0.011);
  const ring = (radius: number, y: number, mat: string, k = 1, turn?: T.Matrix4) => {
    const g = new T.TorusGeometry(radius, line * k, 6, 72).rotateX(Math.PI / 2);
    if (turn) g.applyMatrix4(turn);
    m.add(mat, g, 0, y, 0);
  };
  ring(r, 0, "gold", 1.7);
  for (const q of [-0.5, 0.5]) ring(r * Math.sqrt(1 - q * q), r * q, "gold", 0.6);
  for (let i = 0; i < 4; i++) ring(r, 0, "gold", i ? 0.6 : 1.4, new T.Matrix4().makeRotationY((i * Math.PI) / 4).multiply(new T.Matrix4().makeRotationX(Math.PI / 2)));
  m.beam("gold", [0, -r * 1.12, 0], [0, r * 1.12, 0], line * 1.2);
  m.beam("gold", [-r, 0, 0], [r, 0, 0], line * 0.8);
  m.beam("gold", [0, 0, -r], [0, 0, r], line * 0.8);
  for (const y of [-r, r]) m.add(`glow${suffix}`, new T.SphereGeometry(r * 0.035, 12, 10), 0, y, 0);
  ket(m, `wire${suffix}`, "0", r * 0.26, 0, r * 1.32);
  ket(m, `wire${suffix}`, "1", r * 0.26, 0, -r * 1.32);
  m.add(`shell${suffix}`, new T.SphereGeometry(r * 0.985, 48, 32));
  const group = m.build(materials);

  const a = new Mason();
  a.lathe(`glow${suffix}`, [[line * 1.6, 0], [line * 1.6, r * 0.86], [line * 5, r * 0.86], [0.0005, r]], 10);
  const arrow = a.build(materials);
  group.add(arrow);
  const up = new T.Vector3(0, 1, 0);
  const to = new T.Vector3();
  return {
    group,
    live(time) {
      // Precession about the axis while the angle slowly opens and closes.
      const [phi, theta] = [time * 0.7, 1.15 + Math.sin(time * 0.31) * 0.85];
      to.set(Math.sin(theta) * Math.cos(phi), Math.cos(theta), Math.sin(theta) * Math.sin(phi));
      arrow.quaternion.setFromUnitVectors(up, to);
    },
  };
}

/** Orbits around a middle, each with an electron running round it. */
export function orbits(materials: Materials, r: number, line: number, tilts: [number, number][], suffix: number | "" = ""): Moving {
  const group = new T.Group();
  const ring = new T.TorusGeometry(r, line, 6, 160).rotateX(Math.PI / 2);
  const dot = new T.SphereGeometry(line * 6.5, 14, 10);
  const runners = tilts.map(([x, z], i) => {
    const g = new T.Group();
    g.rotation.set(x, 0, z);
    const e = new T.Mesh(dot, materials[`glow${suffix}`]);
    g.add(new T.Mesh(ring, materials[`shell${suffix}`]), new T.Mesh(ring, materials[`wire${suffix}`]), e);
    group.add(g);
    return { e, speed: 0.55 + i * 0.13, from: i * 2.1 };
  });
  return { group, live: (time) => runners.forEach(({ e, speed, from }) => e.position.set(...at3(time * speed + from, r))) };
}

/**
 * The inside of a dilution refrigerator, hung like a chandelier, as the real ones are: gold plates
 * getting smaller and colder downwards, joined by rods and coiled lines, with the chip at the foot.
 * The hook is at the origin; `s` is the radius of the top plate.
 */
export function cryostat(m: Mason, s: number, chain: number) {
  const plates: [number, number][] = [[1, 0], [0.86, -0.85], [0.74, -1.6], [0.62, -2.3], [0.5, -2.95]];
  m.beam("iron", [0, 0, 0], [0, chain, 0], 0.07 * s);
  for (let i = 0; i < 3; i++) m.beam("iron", at3((i / 3) * 6.2832, 0.85 * s, 0), [0, 1.3 * s, 0], 0.035 * s);
  plates.forEach(([r, y], k) => {
    m.lathe("gold", [[0.01, -0.03], [r, -0.03], [r + 0.015, 0], [r, 0.03], [0.01, 0.03]].map(([a, b]): Pt => [a * s, b * s]), 48, 0, y * s, 0);
    for (let i = 0; i < 24 - k * 3; i++) m.lathe("gold", [[0.018 * s, 0], [0.018 * s, 0.035 * s], [0.0005, 0.04 * s]], 6, ...at3((i / (24 - k * 3)) * 6.2832, (r - 0.05) * s, (y + 0.03) * s));
    const nextPlate = plates[k + 1];
    if (!nextPlate) return;
    const [r1, y1] = nextPlate;
    for (let i = 0; i < 6; i++) m.beam("gold", at3((i / 6) * 6.2832, r1 * 0.88 * s, y * s), at3((i / 6) * 6.2832, r1 * 0.88 * s, y1 * s), 0.036 * s);
    // Lines for the qubits: down, once round in a loop so they can shrink in the cold, and on.
    const n = 16 - k * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.2832 + k * 0.2;
      const q = r1 * 0.62;
      const loop = Array.from({ length: 13 }, (_, j) => {
        const t = j / 12;
        const swing = Math.sin(t * Math.PI * 2) * 0.09;
        return new T.Vector3(Math.cos(a) * (q + swing) * s, (y + (y1 - y) * t) * s, Math.sin(a) * (q + swing) * s);
      });
      m.add(i % 4 === 0 ? "iron" : "gold", new T.TubeGeometry(new T.CatmullRomCurve3(loop), 14, 0.011 * s, 5));
    }
  });
  // The cold end: a can on a stem, with the chip shining through it.
  m.lathe("gold", [[0.05, -3.55], [0.05, -2.95]].map(([a, b]): Pt => [a * s, b * s]), 12);
  m.lathe("gold", [[0.001, -4.25], [0.2, -4.25], [0.2, -4.2], [0.17, -4.2], [0.17, -4.05]].map(([a, b]): Pt => [a * s, b * s]), 24);
  m.lathe("gold", [[0.17, -3.68], [0.2, -3.68], [0.2, -3.55], [0.05, -3.5]].map(([a, b]): Pt => [a * s, b * s]), 24);
  for (let i = 0; i < 6; i++) m.beam("gold", at3((i / 6) * 6.2832, 0.18 * s, -4.1 * s), at3((i / 6) * 6.2832, 0.18 * s, -3.6 * s), 0.022 * s);
  m.box("glow", 0.17 * s, 0.17 * s, 0.17 * s, 0, -3.97 * s, 0, 0.6);
}

/* Framed plates ------------------------------------------------------------------------------ */

/** Eight drawings for the frames: gold ink on dark paper. Four across, two down, each 4 by 5. */
export const PLATES = { across: 4, down: 2 };
function plates(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 1536;
  c.height = 960;
  const g = c.getContext("2d")!;
  const [W, H] = [384, 480];
  const line = (...p: number[]) => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const ellipse = (x: number, y: number, a: number, b: number, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.stroke(); };
  const text = (s: string, x: number, y: number, size: number, italic = true) => { g.font = `${italic ? "italic " : ""}${size}px "EB Garamond", Georgia, serif`; g.fillText(s, x, y); };
  const boxed = (s: string, x: number, y: number) => { g.clearRect(0, 0, 0, 0); g.save(); g.fillStyle = "#191521"; g.fillRect(x - 24, y - 24, 48, 48); g.restore(); g.strokeRect(x - 24, y - 24, 48, 48); text(s, x, y + 2, 30); };
  const drawings: (() => void)[] = [
    // A Bloch sphere and its state.
    () => { ellipse(192, 215, 120, 120); ellipse(192, 215, 120, 34); ellipse(192, 215, 34, 120); line(192, 80, 192, 350); line(192, 215, 268, 138); line(268, 138, 250, 142); line(268, 138, 264, 156); text("|0⟩", 192, 62, 32); text("|1⟩", 192, 374, 32); text("α|0⟩ + β|1⟩", 192, 430, 34); },
    // The circuit that makes a Bell pair.
    () => { line(60, 160, 330, 160); line(60, 270, 330, 270); text("|0⟩", 36, 162, 26); text("|0⟩", 36, 272, 26); boxed("H", 140, 160); g.beginPath(); g.arc(240, 160, 8, 0, 7); g.fill(); ellipse(240, 270, 20, 20); line(240, 160, 240, 290); text("(|00⟩ + |11⟩) / √2", 192, 390, 34); },
    // Schrodinger's equation under a wave packet.
    () => { g.beginPath(); for (let x = 40; x < 345; x += 2) { const u = (x - 192) / 62; g.lineTo(x, 190 - Math.exp(-u * u) * Math.cos(u * 8) * 95); } g.stroke(); g.globalAlpha = 0.5; g.beginPath(); for (let x = 40; x < 345; x += 2) { const u = (x - 192) / 62; g.lineTo(x, 190 - Math.exp(-u * u) * 95); } g.stroke(); g.globalAlpha = 1; line(40, 190, 345, 190); text("iħ ∂ψ/∂t = Ĥψ", 192, 385, 42); },
    // Two slits.
    () => { line(130, 70, 130, 150); line(130, 178, 130, 222); line(130, 250, 130, 330); for (let r = 22; r < 190; r += 22) for (const y of [164, 236]) { g.globalAlpha = 0.75 - r / 300; g.beginPath(); g.arc(130, y, r, -1.35, 1.35); g.stroke(); } g.globalAlpha = 1; g.beginPath(); for (let y = 70; y < 332; y++) { const u = (y - 200) / 130; g.lineTo(318 + Math.cos(u * 15) ** 2 * 42 * Math.exp(-u * u * 2.4), y); } g.stroke(); text("Which way?", 192, 410, 36); },
    // A layered circuit with angles to be learnt.
    () => { for (let i = 0; i < 4; i++) { const y = 95 + i * 75; line(30, y, 350, y); boxed("θ", 95, y); boxed("θ", 260, y); if (i < 3) { const x = 160 + i * 18; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); ellipse(x, y + 75, 11, 11); line(x, y, x, y + 86); } } text("learn θ", 192, 418, 38); },
    // Polarised light: the four states of a key.
    () => { [[0, "0"], [Math.PI / 2, "1"], [Math.PI / 4, "0"], [-Math.PI / 4, "1"]].forEach(([a, bit], i) => { const [x, y] = [115 + (i % 2) * 155, 125 + Math.floor(i / 2) * 145]; ellipse(x, y, 52, 52); const [dx, dy] = [Math.cos(a as number) * 40, -Math.sin(a as number) * 40]; line(x - dx, y - dy, x + dx, y + dy); text(bit as string, x + 62, y + 48, 26, false); }); text("one photon, one bit", 192, 400, 32); },
    // A landscape with a way through the hill.
    () => { const f = (x: number) => 240 - Math.sin((x - 40) * 0.041) * 62 - Math.cos(x * 0.019) * 46; g.beginPath(); for (let x = 36; x < 350; x += 2) g.lineTo(x, f(x)); g.stroke(); g.setLineDash([9, 8]); line(150, 268, 300, 268); g.setLineDash([]); g.beginPath(); g.arc(146, f(146) - 11, 11, 0, 7); g.fill(); text("lowest energy wins", 192, 410, 34); },
    // An atom.
    () => { for (let i = 0; i < 3; i++) ellipse(192, 200, 132, 44, (i * Math.PI) / 3); g.beginPath(); g.arc(192, 200, 12, 0, 7); g.fill(); [[324, 200], [126, 86], [126, 314]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); }); text("E = hν", 192, 405, 42); },
  ];
  drawings.forEach((draw, i) => {
    g.save();
    g.translate((i % 4) * W, Math.floor(i / 4) * H);
    g.beginPath();
    g.rect(0, 0, W, H);
    g.clip();
    const paper = g.createRadialGradient(W / 2, H * 0.42, 30, W / 2, H / 2, 330);
    paper.addColorStop(0, "#2b2436");
    paper.addColorStop(1, "#0f0c16");
    g.fillStyle = paper;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = g.fillStyle = "#f0cd86";
    g.lineWidth = 3;
    g.textAlign = "center";
    g.textBaseline = "middle";
    draw();
    g.restore();
  });
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** One plate as a flat picture facing +z. */
export function plate(m: Mason, which: number, w: number, h: number, x: number, y: number, z: number) {
  const [c, r] = [which % 4, Math.floor(which / 4) % 2];
  const [u0, v0, u1, v1] = [c / 4, 1 - (r + 1) / 2, (c + 1) / 4, 1 - r / 2];
  m.quad("plates", [x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

/* One instrument for each house ----------------------------------------------------------------- */

/** Quantum AI and machine learning: a net of qubits, its links firing layer by layer. */
function net(materials: Materials): Moving {
  const m = new Mason();
  const layers = [3, 5, 5, 2].map((n, l) => Array.from({ length: n }, (_, i): [number, number, number] => [(l - 1.5) * 0.36, (i - (n - 1) / 2) * 0.2, Math.sin(i * 2.4 + l) * 0.13]));
  layers.forEach((layer, l) => layer.forEach((p) => {
    m.add("shell1", new T.SphereGeometry(0.062, 16, 12), ...p);
    m.add("glow1", new T.SphereGeometry(0.022, 10, 8), ...p);
    for (const q of layers[l + 1] ?? []) {
      const g = new T.CylinderGeometry(0.0035, 0.0035, 1, 4, 1, true);
      const [a, b] = [new T.Vector3(...p), new T.Vector3(...q)];
      g.scale(1, a.distanceTo(b), 1).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (l + uv.getY(i)) * 5, 0.5);
      m.add("wire1", g, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    }
  }));
  const group = m.build(materials);
  return { group, live: (t) => { group.rotation.y = Math.sin(t * 0.25) * 0.7; } };
}

/** Quantum-safe cryptography: a lattice with a key in it that nobody can reach by the short way. */
function lattice(materials: Materials): Moving {
  const m = new Mason();
  const at = (i: number, j: number, k: number): [number, number, number] => [i * 0.22 + j * 0.05, k * 0.22, j * 0.21 + k * 0.04];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
    if (Math.abs(i) + Math.abs(j) + Math.abs(k) > 4) continue;
    m.add("glow2", new T.OctahedronGeometry(0.014), ...at(i, j, k));
    for (const [a, b, c] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) if (Math.abs(i + a) + Math.abs(j + b) + Math.abs(k + c) <= 4 && Math.max(i + a, j + b, k + c) <= 2) m.beam("thin2", at(i, j, k), at(i + a, j + b, k + c), 0.005);
  }
  const group = m.build(materials);
  const k = new Mason();
  k.add("gold", new T.TorusGeometry(0.075, 0.017, 8, 28), 0, 0.13, 0);
  k.beam("gold", [0, 0.06, 0], [0, -0.17, 0], 0.03);
  for (const y of [-0.15, -0.09]) k.beam("gold", [0, y, 0], [0.07, y, 0], 0.024);
  const key = k.build(materials);
  group.add(key);
  return { group, live: (t) => { group.rotation.y = t * 0.16; key.rotation.y = -t * 0.7; } };
}

/** Quantum optimisation: an energy landscape, and a state that tunnels to the lowest valley. */
function landscape(materials: Materials): Moving {
  const f = (x: number, y: number) => 0.17 * Math.sin(x * 9) * Math.cos(y * 7) + 0.11 * Math.cos(x * 5 + y * 6) - 0.16 * Math.exp(-((x - 0.32) ** 2 + (y - 0.1) ** 2) * 18);
  const m = new Mason();
  const n = 22;
  const R = 0.56;
  for (const swap of [false, true])
    for (let i = 0; i <= n; i++) {
      let last: number[] | null = null;
      for (let j = 0; j <= n; j++) {
        const [u, v] = [(i / n) * 2 * R - R, (j / n) * 2 * R - R];
        const [x, z] = swap ? [v, u] : [u, v];
        const p = Math.hypot(x, z) < R ? [x, f(x, z), z] : null;
        if (p && last) m.beam("thin3", last, p, 0.0065);
        last = p;
      }
    }
  m.add("gold", new T.TorusGeometry(R + 0.02, 0.014, 6, 64).rotateX(Math.PI / 2));
  const group = m.build(materials);
  // Tipped towards whoever is looking, so the valleys show.
  group.rotation.x = 0.42;
  const ball = new T.Mesh(new T.SphereGeometry(0.036, 16, 12), materials.glow3);
  group.add(ball);
  const valleys: Pt[] = [[-0.36, -0.22], [-0.12, 0.3], [0.05, -0.3], [0.32, 0.1]];
  return {
    group,
    live(t) {
      const s = (t * 0.3) % valleys.length;
      const [i, q] = [Math.floor(s), Math.min(1, Math.max(0, (s % 1) * 4 - 3))];
      const [a, b] = [valleys[i], valleys[(i + 1) % valleys.length]];
      const [x, z] = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
      // Straight through the hills, not over them.
      ball.position.set(x, f(a[0], a[1]) * (1 - q) + f(b[0], b[1]) * q + 0.036, z);
      group.rotation.y = t * 0.1;
    },
  };
}

export function instrument(house: number, materials: Materials): Moving {
  if (house === 0) {
    // Quantum algorithms: a compass whose needle is a state.
    const b = blochSphere(materials, 0.42, 0);
    const o = orbits(materials, 0.6, 0.006, [[0.5, 0.3]], 0);
    b.group.add(o.group);
    return { group: b.group, live: (t) => { b.live(t); o.live(t); } };
  }
  return [net, lattice, landscape][house - 1](materials);
}

/** A drawing of an atom in stars, joined by faint lines, for the sky. */
export function constellation(materials: Materials, from: T.Vector3, size: number): T.Group {
  const m = new Mason();
  const rnd = seeded(19);
  for (let k = 0; k < 3; k++) {
    const turn = (k * Math.PI) / 3 + 0.2;
    const p = (a: number): Pt => { const [x, y] = [Math.cos(a), Math.sin(a) * 0.36]; return [(x * Math.cos(turn) - y * Math.sin(turn)) * size, (x * Math.sin(turn) + y * Math.cos(turn)) * size]; };
    const stars = Array.from({ length: 11 }, (_, i) => (i / 11) * Math.PI * 2 + (rnd() - 0.5) * 0.25);
    stars.forEach((a, i) => {
      const b = i + 1 < stars.length ? stars[i + 1] : stars[0] + Math.PI * 2;
      trace(m, "wire", [p(a), p(b)], size * 0.008);
      m.add("glow", new T.CircleGeometry(size * (0.012 + rnd() * 0.014), 10), ...p(a), 0.1);
    });
  }
  m.add("glow", new T.CircleGeometry(size * 0.045, 16), 0, 0, 0.1);
  const group = m.build(materials);
  group.position.copy(from);
  group.lookAt(0, 0, 0);
  return group;
}
