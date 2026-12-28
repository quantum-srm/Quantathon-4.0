import * as T from "three";
import { day } from "../day";

/** The qubit of "Catch the qubit": an atom made of light, in two places, and the wave that joins them. */

/** An atom made of light: it can be solid, or only partly here. */
export function ghost(): { group: T.Group; set(k: number, colour: T.Color): void; spin: T.Object3D[] } {
  const group = new T.Group();
  const light = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const heart = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending });
  const halo = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { colour: { value: new T.Color() }, much: { value: 1 } },
    vertexShader: "varying vec2 at; void main(){ at = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * c; }",
    fragmentShader: "varying vec2 at; uniform vec3 colour; uniform float much; void main(){ float r = length(at); gl_FragColor = vec4(colour * much * pow(max(0., 1. - r), 2.6) * .7, 1.); }",
  });
  group.add(new T.Mesh(new T.PlaneGeometry(4.4, 4.4), halo), new T.Mesh(new T.SphereGeometry(0.2, 24, 16), heart));
  const spin = [0, 1, 2].map((i) => {
    const ring = new T.Group();
    ring.add(new T.Mesh(new T.TorusGeometry(0.82, 0.02, 8, 72), light));
    const e = new T.Mesh(new T.SphereGeometry(0.07, 14, 10), heart);
    e.position.x = 0.82;
    ring.add(e);
    const tilt = new T.Group();
    tilt.rotation.set(1.2, 0, (i * Math.PI) / 3);
    tilt.rotation.order = "ZXY";
    tilt.add(ring);
    group.add(tilt);
    return ring;
  });
  return {
    group,
    spin,
    set(k, colour) {
      group.visible = k > 0.004;
      light.color.copy(colour).multiplyScalar(1.5 * k);
      heart.color.copy(colour).lerp(new T.Color("#fff"), 0.6).multiplyScalar(3 * k);
      halo.uniforms.colour.value.copy(colour);
      halo.uniforms.much.value = k;
    },
  };
}

/** The wave that joins the two places while the atom is in both. */
export function tie(): T.Mesh<T.BufferGeometry, T.ShaderMaterial> {
  const n = 80;
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(Array.from({ length: (n + 1) * 2 }, (_, i) => [Math.floor(i / 2) / n, i % 2 ? 1 : -1, 0]).flat(), 3));
  g.setIndex(Array.from({ length: n }, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { a: { value: new T.Vector3() }, b: { value: new T.Vector3() }, time: day.time, much: { value: 0 } },
      vertexShader: `uniform vec3 a, b; uniform float time; varying vec2 at;
        void main(){ at = position.xy; float t = position.x; vec3 p = mix(a, b, t);
          p.y += sin(t * 25. - time * 5.) * .24 * sin(t * 3.14159);
          vec4 v = modelViewMatrix * vec4(p, 1.); v.y += position.y * .05; gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec2 at; uniform float time, much;
        void main(){ float ends = smoothstep(.06, .2, at.x) * smoothstep(.94, .8, at.x); float beat = .55 + .45 * cos((at.x - .5) * 34.) * cos(time * 5.);
          gl_FragColor = vec4(vec3(.42,.95,.86) * (1. - at.y * at.y) * ends * beat * much * .8, 1.); }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
