import * as T from "three";

/**
 * Cascaded shadows. The sun has two shadow maps: a wide one for the whole view, and a fine one that
 * covers only the ground near the visitor. Every built-in material picks between them, point by point.
 * The second light carries the fine map and gives no light of its own.
 */
const LINE = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;
const from = (i: number) =>
  `getShadow(directionalShadowMap[${i}], directionalLightShadows[${i}].shadowMapSize, directionalLightShadows[${i}].shadowIntensity, directionalLightShadows[${i}].shadowBias, directionalLightShadows[${i}].shadowRadius, vDirectionalShadowCoord[${i}])`;

export function cascades() {
  const chunk = T.ShaderChunk.lights_fragment_begin;
  if (chunk.includes("nearMap")) return;
  const at = chunk.indexOf("#if ( NUM_DIR_LIGHTS > 0 )");
  const [head, tail] = [chunk.slice(0, at), chunk.slice(at)];
  if (at < 0 || !LINE.test(tail)) return console.warn("Cascaded shadows are off: the engine's light code has changed");
  T.ShaderChunk.lights_fragment_begin =
    head +
    tail
      .replace(
        LINE,
        (one) => `
        #if NUM_DIR_LIGHT_SHADOWS > 1
          #if UNROLLED_LOOP_INDEX == 0
          if (directLight.visible && receiveShadow) {
            vec3 edge = abs(vDirectionalShadowCoord[1].xyz - .5);
            float nearMap = 1. - smoothstep(.43, .49, max(edge.x, max(edge.y, edge.z)));
            float lit = nearMap < 1. ? ${from(0)} : 1.;
            directLight.color *= nearMap > 0. ? mix(lit, ${from(1)}, nearMap) : lit;
          }
          #endif
        #else
          ${one}
        #endif`,
      )
      .replace("RE_Direct( directLight,", "if (UNROLLED_LOOP_INDEX == 0) RE_Direct( directLight,");
}

/** The light that carries the fine map. `half` is half the side of the square it covers. */
export class NearShadow {
  readonly light = new T.DirectionalLight("#fff", 0);
  private at = new T.Vector3(1e9, 0, 0);
  private half = 0;

  constructor(size: number) {
    const { light } = this;
    light.castShadow = true;
    light.shadow.mapSize.setScalar(size);
    light.shadow.autoUpdate = false;
    light.shadow.bias = -0.0004;
    light.shadow.radius = 2.4;
  }

  /** Cover the ground round `middle`. Moves in whole steps, so that still shadows do not crawl. Says whether it has to be drawn again. */
  follow(middle: T.Vector3, half: number, from: T.Vector3, moved: boolean): boolean {
    const { light } = this;
    const resized = Math.abs(half - this.half) > 0.5;
    if (!resized && !moved && this.at.distanceTo(middle) < half * 0.22) return false;
    if (resized || this.at.distanceTo(middle) >= half * 0.22) this.at.copy(middle);
    if (resized) {
      this.half = half;
      Object.assign(light.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 520 });
      light.shadow.camera.updateProjectionMatrix();
      light.shadow.normalBias = Math.max(0.05, half * 0.0016);
    }
    light.target.position.copy(this.at);
    light.target.updateMatrixWorld();
    light.position.copy(from).normalize().multiplyScalar(260).add(this.at);
    light.updateMatrixWorld();
    light.shadow.needsUpdate = true;
    return true;
  }
}
