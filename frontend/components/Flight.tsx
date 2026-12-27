"use client";

import { useEffect, useRef } from "react";
import type * as Three from "three";

/**
 * The live 3D layer: a besom broom that crosses the page as you scroll, and a small gold atom that
 * darts about and dodges the pointer. Both keep to the empty bands between sections, so they never
 * pass behind words, and wait until the castle at the top has been left behind.
 * Decorative: without WebGL, or with reduced motion, it is simply not there.
 */
export function Flight() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop = () => {};
    let gone = false;
    import("three")
      .then(async (T) => {
        const end = await fly(T, canvas);
        if (gone) end();
        else stop = end;
      })
      .catch((error) => console.warn("The 3D layer did not start", error));
    return () => {
      gone = true;
      stop();
    };
  }, []);

  return <canvas ref={ref} className="flight" aria-hidden="true" />;
}

/** The same "random" numbers every time, so the broom is always the same broom. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function makeBroom(T: typeof Three, bark: Three.Texture, normal: Three.Texture) {
  const broom = new T.Group();
  const rnd = seeded(7);

  const handlePath = new T.CatmullRomCurve3(
    [[-0.5, 0, 0], [0.2, 0.05, 0.02], [0.9, 0.0, -0.02], [1.6, 0.09, 0.01], [2.15, 0.05, 0]].map(([x, y, z]) => new T.Vector3(x, y, z)),
  );
  const wood = new T.MeshStandardMaterial({ map: bark, normalMap: normal, roughness: 0.62, color: "#e0a870" });
  broom.add(new T.Mesh(new T.TubeGeometry(handlePath, 60, 0.055, 14), wood));
  const tip = new T.Mesh(new T.SphereGeometry(0.056, 14, 10), wood);
  tip.position.set(2.15, 0.05, 0);
  broom.add(tip);

  // The brush: several hundred thin twigs, bound near the handle, swelling, then drawn to a point.
  const shapes = Array.from({ length: 6 }, () => {
    const bend = (rnd() - 0.5) * 0.12;
    const path = new T.CatmullRomCurve3([
      new T.Vector3(0, 0.05, 0),
      new T.Vector3(-0.35, 0.17, bend * 0.5),
      new T.Vector3(-0.8, 0.2, bend),
      new T.Vector3(-1.3, 0.07, bend * 0.4),
    ]);
    return new T.TubeGeometry(path, 9, 0.0085, 4);
  });
  const twig = new T.MeshStandardMaterial({ map: bark, roughness: 0.9 });
  const place = new T.Object3D();
  const tone = new T.Color();
  for (const shape of shapes) {
    const twigs = new T.InstancedMesh(shape, twig, 110);
    for (let i = 0; i < 110; i++) {
      const out = Math.sqrt(rnd());
      place.rotation.set(rnd() * Math.PI * 2, 0, (rnd() - 0.5) * 0.05);
      place.scale.set(0.8 + rnd() * 0.32, 0.15 + out * 0.95, 0.15 + out * 0.95);
      place.position.set(-0.42 + rnd() * 0.05, 0, 0);
      place.updateMatrix();
      twigs.setMatrixAt(i, place.matrix);
      twigs.setColorAt(i, tone.setHSL(0.075 + rnd() * 0.03, 0.5, 0.62 + rnd() * 0.3));
    }
    broom.add(twigs);
  }

  const gold = new T.MeshStandardMaterial({ color: "#d9a441", metalness: 1, roughness: 0.26 });
  for (const [x, r] of [[-0.45, 0.085], [-0.52, 0.105], [-0.59, 0.125]]) {
    const band = new T.Mesh(new T.TorusGeometry(r, 0.021, 10, 40), gold);
    band.rotation.y = Math.PI / 2;
    band.position.x = x;
    broom.add(band);
  }
  return broom;
}

function makeAtom(T: typeof Three) {
  const atom = new T.Group();
  const gold = new T.MeshStandardMaterial({ color: "#f2bd4b", metalness: 1, roughness: 0.16 });
  atom.add(new T.Mesh(new T.SphereGeometry(0.4, 40, 28), gold));
  for (const turn of [0, Math.PI / 2]) {
    const seam = new T.Mesh(new T.TorusGeometry(0.4, 0.016, 8, 60), gold);
    seam.rotation.y = turn;
    atom.add(seam);
  }
  const rings = [0, 1, 2].map((i) => {
    const ring = new T.Group();
    ring.add(new T.Mesh(new T.TorusGeometry(0.82, 0.016, 8, 80), gold));
    const electron = new T.Mesh(new T.SphereGeometry(0.075, 16, 12), new T.MeshStandardMaterial({ color: "#fff1c4", emissive: "#ffb938", emissiveIntensity: 1.6 }));
    electron.position.x = 0.82;
    ring.add(electron);
    const tilt = new T.Group();
    tilt.rotation.set(1.15, (i * Math.PI) / 3, 0);
    tilt.rotation.order = "YXZ";
    tilt.add(ring);
    atom.add(tilt);
    return ring;
  });
  return { atom, rings };
}

async function fly(T: typeof Three, canvas: HTMLCanvasElement): Promise<() => void> {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.6;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));

  const load = (name: string) => new T.TextureLoader().loadAsync(`/magic/${name}.webp`);
  const [bark, normal, room] = await Promise.all([load("bark"), load("bark-normal"), load("reflections")]);
  bark.colorSpace = room.colorSpace = T.SRGBColorSpace;
  for (const t of [bark, normal]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(5, 0.5);
  }
  room.mapping = T.EquirectangularReflectionMapping;
  const blur = new T.PMREMGenerator(renderer);

  const scene = new T.Scene();
  scene.environment = blur.fromEquirectangular(room).texture;
  const warm = new T.DirectionalLight("#ffc582", 3.6);
  warm.position.set(-3, 4, 5);
  const moon = new T.DirectionalLight("#7f9dff", 2.6);
  moon.position.set(4, 3, -3);
  scene.add(warm, moon);

  const broom = makeBroom(T, bark, normal);
  const { atom, rings } = makeAtom(T);
  scene.add(broom, atom);

  // Gold dust shed by the brush.
  const DUST = 120;
  const spots = new Float32Array(DUST * 3).fill(999);
  const age = new Float32Array(DUST);
  const dustShape = new T.BufferGeometry();
  dustShape.setAttribute("position", new T.BufferAttribute(spots, 3));
  const dust = new T.Points(
    dustShape,
    new T.PointsMaterial({ color: "#ffcf70", size: 0.045, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }),
  );
  dust.frustumCulled = false;
  scene.add(dust);

  // The view is 10 units tall, so positions below are in tenths of the window's height.
  const DEPTH = 20;
  const camera = new T.PerspectiveCamera((2 * Math.atan(5 / DEPTH) * 180) / Math.PI, 1, 1, 60);
  camera.position.z = DEPTH;
  let wide = 10;
  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    wide = 10 * camera.aspect;
    broom.scale.setScalar(Math.min(1.25, wide * 0.115));
    atom.scale.setScalar(Math.min(0.42, wide * 0.06));
  };
  resize();
  window.addEventListener("resize", resize);

  // The middle of the empty band between each pair of sections, measured down the page in pixels.
  let gaps: number[] = [];
  const measure = () => {
    const words = [...document.querySelectorAll("main > section > .front, main ~ section > .front")].map((el) => el.getBoundingClientRect());
    gaps = words.slice(1).map((box, i) => words[i].bottom + Math.min((box.top - words[i].bottom) / 2, 150) + window.scrollY);
  };
  measure();
  const watch = new ResizeObserver(measure);
  watch.observe(document.body);

  const pointer = new T.Vector3(99, 99, 0);
  const point = (e: PointerEvent) => pointer.set((e.clientX / window.innerWidth - 0.5) * wide, (0.5 - e.clientY / window.innerHeight) * 10, 0);
  window.addEventListener("pointermove", point, { passive: true });

  const aim = new T.Vector3();
  const was = new T.Vector3();
  const speed = new T.Vector3();
  const dart = new T.Vector3(wide * 0.1, 3, 0);
  const tail = new T.Vector3();
  let nextDart = 0;
  let facing = 1;
  let next = 0;
  let last = performance.now();
  let first = true;
  let jumped = false;
  let lastBand = -1;
  const castle = document.querySelector(".castle-stage");
  let resting = false;
  const spot = new T.Vector3();

  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const t = now / 1000;

    // The nearest band: the broom crosses it as it travels up the window, left to right, then back.
    const tall = window.innerHeight;
    if (castle && castle.getBoundingClientRect().bottom > tall * 0.2) {
      if (!resting) renderer.clear();
      resting = first = true;
      return;
    }
    resting = false;
    let near = 0;
    gaps.forEach((g, i) => {
      if (Math.abs(g - window.scrollY - tall / 2) < Math.abs(gaps[near] - window.scrollY - tall / 2)) near = i;
    });
    const down = (gaps[near] - window.scrollY) / tall;
    const bandY = (0.5 - down) * 10;
    const way = near % 2 ? 1 : -1;
    const across = way * (0.5 - down) * 1.5;
    const band = near;
    aim.set(across * wide, bandY + Math.sin(t * 1.3) * 0.12, 0);
    // A new band starts from outside the window, never by cutting across the words.
    if (band !== lastBand && !first) {
      broom.position.copy(aim);
      nextDart = 0;
      jumped = true;
    }
    lastBand = band;
    was.copy(broom.position);
    if (first) broom.position.copy(aim);
    else broom.position.set(broom.position.x + (aim.x - broom.position.x) * (1 - Math.exp(-dt * 5)), aim.y, 0);
    if (first || jumped) speed.set(0, 0, 0);
    else speed.lerp(tail.set((broom.position.x - was.x) / (dt || 1), 0, 0), 0.12);
    if (Math.abs(speed.x) > 0.5) facing = Math.sign(speed.x);
    const turn = facing > 0 ? -0.35 : Math.PI + 0.35;
    broom.rotation.y += (turn - broom.rotation.y) * (1 - Math.exp(-dt * 4));
    broom.rotation.z = 0.16 + Math.max(-0.5, Math.min(0.5, speed.x * 0.01)) + Math.sin(t * 1.1) * 0.05;
    broom.rotation.x = Math.sin(t * 0.8) * 0.12 + speed.x * 0.02;

    broom.updateMatrixWorld();
    for (let i = 0; i < DUST; i++) {
      age[i] += dt;
      spots[i * 3 + 1] -= dt * 0.35;
      if (age[i] > 1.6) spots[i * 3] = 999;
    }
    for (let n = 0; n < (Math.abs(speed.x) > 1 ? 2 : Math.random() < 0.2 ? 1 : 0); n++) {
      tail.set(-1.3 - Math.random() * 0.4, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.35).applyMatrix4(broom.matrixWorld);
      tail.toArray(spots, next * 3);
      age[next] = 0;
      next = (next + 1) % DUST;
    }
    dustShape.attributes.position.needsUpdate = true;

    // The atom hangs still, then darts; it leaves at once if the pointer comes near.
    if (t > nextDart || atom.position.distanceTo(pointer) < 1.4) {
      // Anywhere in the band but where the broom is.
      let x = 0;
      for (let tries = 0; tries < 8; tries++) {
        x = (Math.random() - 0.5) * wide * 0.86;
        if (Math.abs(x - aim.x) > wide * 0.24) break;
      }
      dart.set(x, (Math.random() - 0.5) * 0.7, 1);
      nextDart = t + 1.6 + Math.random() * 2.4;
    }
    spot.set(dart.x, bandY + dart.y, 1);
    if (first || jumped) atom.position.copy(spot);
    else atom.position.set(atom.position.x + (spot.x - atom.position.x) * (1 - Math.exp(-dt * 3.4)), spot.y, 1);
    jumped = false;
    atom.position.y += Math.sin(t * 5) * 0.006;
    atom.rotation.y = t * 0.9;
    rings.forEach((ring, i) => (ring.rotation.z = t * (2.4 + i * 0.7)));

    first = false;
    renderer.render(scene, camera);
  });
  canvas.classList.add("on");

  return () => {
    renderer.setAnimationLoop(null);
    window.removeEventListener("resize", resize);
    watch.disconnect();
    window.removeEventListener("pointermove", point);
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Points) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    for (const x of [bark, normal, room]) x.dispose();
    blur.dispose();
    renderer.dispose();
  };
}
