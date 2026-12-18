import type { MeshStandardMaterial } from 'three';

/**
 * Tara HQ2: map a material's colour texture by world position (x, z) instead
 * of each block's own UVs, so a floor pattern runs on across the whole room
 * (planks of random lengths, carpet tiles, stone tiles) instead of repeating
 * every block. `metres` is how much floor one copy of the texture covers.
 * Works for plain and instanced meshes.
 */
export function mapByWorldPosition<T extends MeshStandardMaterial>(material: T, metres: number): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.worldUvScale = { value: 1 / metres };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float worldUvScale;')
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
#ifdef USE_MAP
  {
    vec4 worldUvPos = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      worldUvPos = instanceMatrix * worldUvPos;
    #endif
    worldUvPos = modelMatrix * worldUvPos;
    vMapUv = worldUvPos.xz * worldUvScale;
  }
#endif`,
      );
  };
  material.customProgramCacheKey = () => `world-uv-${metres}`;
  return material;
}
