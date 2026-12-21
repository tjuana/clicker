import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, Vector3 } from 'three';

/** In tiles and seconds. The box is centred on the camera; a flake that leaves it comes back. */
const SNOW = {
  count: 3000,
  box: [8, 4, 8] as const,
  fall: 0.35,
  drift: 0.12,
  size: 0.02,
  // Largest flake, in CSS pixels; chosen by eye at dpr 2 (10 device pixels). It is a CSS figure
  // because gl_PointSize counts device pixels: a fixed 10 made flakes twice as big at dpr 1.
  maxCss: 5,
};

const vertexShader = /* glsl */ `
  uniform float time;
  uniform vec3 centre;
  uniform vec3 box;
  uniform float fall;
  uniform float drift;
  uniform float size;
  uniform float scale;
  uniform float maxSize;
  attribute float phase;
  varying float fade;
  void main() {
    vec3 p = position * box;
    p.y -= time * fall * (0.6 + 0.8 * phase);
    float swirl = time * 0.8 + phase * 6.2832;
    p.x += sin(swirl) * drift;
    p.z += cos(swirl * 0.7) * drift;
    // A flake keeps its place in the world and wraps round inside the box about the camera.
    p = mod(p - centre + 0.5 * box, box) - 0.5 * box + centre;
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(size * scale / -view.z, 1.0, maxSize);
    // Thinner towards the box's edge, so the wrap never shows as a wall of flakes.
    fade = 1.0 - smoothstep(0.35, 0.5, length((p - centre) / box));
  }
`;

const fragmentShader = /* glsl */ `
  varying float fade;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    gl_FragColor = vec4(vec3(0.97), fade * smoothstep(0.5, 0.15, d) * 0.85);
  }
`;

/**
 * Snow: one point cloud, moved by its vertex shader from a clock and a per-flake phase. The CPU
 * only sets four uniforms a frame. One draw.
 */
export function Snow() {
  const { cloud, uniforms } = useMemo(() => {
    const seeds = new Float32Array(SNOW.count * 3);
    const phase = new Float32Array(SNOW.count);
    // Decoration seen by one player only: no rule depends on it, so the browser's random is fine.
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
    for (let i = 0; i < phase.length; i++) phase[i] = Math.random();
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(seeds, 3));
    geometry.setAttribute('phase', new Float32BufferAttribute(phase, 1));
    const uniforms = {
      time: { value: 0 },
      centre: { value: new Vector3() },
      box: { value: new Vector3(...SNOW.box) },
      fall: { value: SNOW.fall },
      drift: { value: SNOW.drift },
      size: { value: SNOW.size },
      scale: { value: 1 },
      maxSize: { value: SNOW.maxCss },
    };
    const material = new ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
    });
    const cloud = new Points(geometry, material);
    // Every flake's place is made in the shader; the geometry's own bounds mean nothing.
    cloud.frustumCulled = false;
    return { cloud, uniforms };
  }, []);

  useEffect(
    () => () => {
      cloud.geometry.dispose();
      cloud.material.dispose();
    },
    [cloud],
  );

  useFrame((state) => {
    uniforms.time.value = state.clock.elapsedTime;
    uniforms.centre.value.copy(state.camera.position);
    // Pixels per tile at a distance of one tile: the canvas height over the view's height there.
    uniforms.scale.value =
      (state.size.height * state.viewport.dpr * (state.camera.projectionMatrix.elements[5] ?? 1)) /
      2;
    // Device pixels, so the cap looks the same on every pixel density.
    uniforms.maxSize.value = SNOW.maxCss * state.viewport.dpr;
  });

  return <primitive object={cloud} />;
}
