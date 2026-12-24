import * as THREE from 'three';

export interface ThermalUniforms {
  uThermalBlend: { value: number };
  uSurfaceTemp: { value: number };
  uTime: { value: number };
}

export interface ThermalMaterialEntry {
  material: THREE.MeshStandardMaterial;
  uniforms: ThermalUniforms;
}

/**
 * Enhances a MeshStandardMaterial with a uniform-driven Infrared Thermal-Heatmap
 * overlay (ironbow/FLIR ramp + subtle isotherm contours) that blends smoothly
 * with zero runtime shader recompiles.
 */
export function createThermalStandardMaterial(
  params: THREE.MeshStandardMaterialParameters,
  initialTemp = 25.0
): ThermalMaterialEntry {
  const material = new THREE.MeshStandardMaterial(params);
  const uniforms: ThermalUniforms = {
    uThermalBlend: { value: 0.0 },
    uSurfaceTemp: { value: initialTemp },
    uTime: { value: 0.0 },
  };

  material.customProgramCacheKey = () => 'solar-shade-thermal-v1';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uThermalBlend = uniforms.uThermalBlend;
    shader.uniforms.uSurfaceTemp = uniforms.uSurfaceTemp;
    shader.uniforms.uTime = uniforms.uTime;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vThermalWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vThermalWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uThermalBlend;
        uniform float uSurfaceTemp;
        uniform float uTime;
        varying vec3 vThermalWorldPos;

        vec3 ironbowRamp(float t) {
          // t in [0..1] maps 19°C -> 52°C
          vec3 c0 = vec3(0.08, 0.14, 0.56); // 19°C deep indigo-blue
          vec3 c1 = vec3(0.02, 0.56, 0.86); // 24°C cool cyan
          vec3 c2 = vec3(0.10, 0.85, 0.64); // 28°C comfort teal
          vec3 c3 = vec3(0.98, 0.82, 0.16); // 35°C warm yellow
          vec3 c4 = vec3(0.98, 0.30, 0.12); // 43°C hot orange-red
          vec3 c5 = vec3(1.00, 0.10, 0.58); // 52°C+ magenta hot
          if (t < 0.20) return mix(c0, c1, t / 0.20);
          if (t < 0.40) return mix(c1, c2, (t - 0.20) / 0.20);
          if (t < 0.65) return mix(c2, c3, (t - 0.40) / 0.25);
          if (t < 0.85) return mix(c3, c4, (t - 0.65) / 0.20);
          return mix(c4, c5, clamp((t - 0.85) / 0.15, 0.0, 1.0));
        }`
      )
      .replace(
        '#include <dithering_fragment>',
        `if (uThermalBlend > 0.001) {
          // Subtle spatial gradient so surfaces feel like live IR imagery
          float spatialVar = sin(vThermalWorldPos.x * 0.65 + vThermalWorldPos.z * 0.55) * 0.8
                           + (vThermalWorldPos.y * 0.35);
          float localTemp = uSurfaceTemp + spatialVar;
          float normT = clamp((localTemp - 19.0) / 33.0, 0.0, 1.0);
          vec3 irCol = ironbowRamp(normT);
          // Crisp isotherm contour bands every 4°C
          float iso = abs(fract(localTemp * 0.25) - 0.5);
          float line = 1.0 - smoothstep(0.02, 0.07, iso);
          irCol = mix(irCol, vec3(1.0, 1.0, 1.0), line * 0.16);
          // Preserve subtle directional shading depth in thermal view
          float lum = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
          irCol *= (0.76 + 0.32 * clamp(lum, 0.0, 1.0));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, irCol, uThermalBlend);
        }
        #include <dithering_fragment>`
      );
  };

  return { material, uniforms };
}
