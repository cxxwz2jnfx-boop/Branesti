import * as THREE from 'three';

export interface WindFoliageHandle {
  material: THREE.MeshStandardMaterial;
  uniforms: {
    uWindTime: { value: number };
    uWindStrength: { value: number };
  };
}

/**
 * Creates a stylized matte MeshStandardMaterial with a lightweight vertex wind sway injected via onBeforeCompile.
 */
export function createWindFoliageMaterial(colorHex: number): WindFoliageHandle {
  const uniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 0.18 },
  };

  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.93,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uWindTime;
    shader.uniforms.uWindStrength = uniforms.uWindStrength;

    shader.vertexShader =
      `uniform float uWindTime;\nuniform float uWindStrength;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      /* glsl */ `
        #include <begin_vertex>
        float swayFactor = clamp(position.y * 0.18, 0.0, 1.5);
        float phase = uWindTime * 1.45 + position.x * 0.6 + position.z * 0.5;
        #ifdef USE_INSTANCING
          phase += instanceMatrix[3][0] * 0.12 + instanceMatrix[3][2] * 0.11;
        #endif
        transformed.x += sin(phase) * uWindStrength * swayFactor;
        transformed.z += cos(phase * 0.82) * uWindStrength * 0.65 * swayFactor;
      `
    );
  };

  material.customProgramCacheKey = () => `wind_foliage_${colorHex}`;
  return { material, uniforms };
}
