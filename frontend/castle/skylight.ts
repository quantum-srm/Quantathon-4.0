import * as T from "three";
import { day } from "./day";

/**
 * Light from the sky itself. The sky of the hour is drawn into a small cube, with the lake and the
 * land as its lower half, and blurred for every roughness: metal, wet stone and varnish then
 * mirror the real sky, and shade takes its colour from it.
 */
export class SkyLight {
  private maker: T.PMREMGenerator;
  private scene = new T.Scene();
  private kept: T.WebGLRenderTarget | null = null;
  private drawn = new T.Vector4(9, 9, 9, 9);

  constructor(renderer: T.WebGLRenderer, sky: T.Mesh<T.BufferGeometry, T.ShaderMaterial>, private size: number) {
    this.maker = new T.PMREMGenerator(renderer);
    const { material } = sky;
    const dome = new T.Mesh(
      new T.SphereGeometry(50, 24, 16),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms: day,
        vertexShader: material.vertexShader,
        fragmentShader: material.fragmentShader
          // Stars and the discs of sun and moon would only sparkle: the lamps stand for them.
          .replace("gl_FragColor = vec4(mix(c, k.rgb, k.a), 1.);", `c = min(mix(heaven(d), k.rgb, k.a), vec3(6.));
            vec3 low = mix(airHaze * .5 + airFill * .10, airFill * vec3(.12,.15,.11), smoothstep(-.05, -.6, d.y));
            gl_FragColor = vec4(mix(low, c, smoothstep(-.06, .02, d.y)), 1.);`),
      }),
    );
    dome.frustumCulled = false;
    this.scene.add(dome);
  }

  /** The light of the hour, drawn again once the hour has moved on enough to tell. */
  now(): T.Texture {
    const { airLow: low, airHigh: high, airGlow: glow } = day;
    const v = new T.Vector4(low.value.r + low.value.g, high.value.b * 3, glow.value.r, day.airSun.value.y * 2);
    if (!this.kept || v.sub(this.drawn).length() > 0.09) {
      this.drawn.add(v);
      const old = this.kept;
      this.kept = this.maker.fromScene(this.scene, 0, 1, 100, { size: this.size });
      old?.dispose();
    }
    return this.kept.texture;
  }

  dispose() {
    this.kept?.dispose();
    this.maker.dispose();
  }
}
