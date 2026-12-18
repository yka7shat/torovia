import type { Material } from 'three';

/**
 * Tara HQ round 10: one clock for small motion in the world (leaves swaying).
 * AmbientClock advances it every frame; materials read it in their shader, so
 * the motion costs no draw calls and no work on the CPU per plant.
 */
export const ambientTime = { value: 0 };

/** How far a leaf cluster leans, in its own size (a ball 0.3 m across moves ~1.5 cm). */
const SWAY = 0.05;

/**
 * Leaves sway gently. Each plant's phase comes from where it stands, so
 * neighbours move out of step, like a draft through the room.
 */
export function withSway<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ambientTime = ambientTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float ambientTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  vec3 swayAt = vec3(0.0);
  #ifdef USE_INSTANCING
    swayAt = instanceMatrix[3].xyz;
  #endif
  float phase = swayAt.x * 1.7 + swayAt.z * 1.3;
  float lean = sin(ambientTime * 1.1 + phase) + 0.4 * sin(ambientTime * 2.3 + phase * 1.9);
  // Only the top half of each cluster moves; its base stays put.
  float up = clamp(position.y + 0.5, 0.0, 1.0);
  transformed.x += lean * ${SWAY.toFixed(3)} * up;
  transformed.z += lean * ${(SWAY * 0.6).toFixed(3)} * up;
}`,
      );
  };
  material.customProgramCacheKey = () => 'tara-sway';
  return material;
}
