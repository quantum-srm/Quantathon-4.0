import * as T from "three";
import { seeded } from "./kit";

/** What flies round the hall: a besom broom, and the small gold atom it is always chasing. */
export function makeBroom(bark: T.Texture, normal: T.Texture) {
  bark.colorSpace = T.SRGBColorSpace;
  for (const t of [bark, normal]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(5, 0.5);
  }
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

export function makeAtom() {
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
