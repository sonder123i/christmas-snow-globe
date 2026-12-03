import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import type { AudioMetrics, GestureKind, TreeDisplayMode } from '../../types/gift';
import { TREE_HEIGHT, TREE_RADIUS } from './StarlightTree';

interface AuroraRibbonProps {
  mode: TreeDisplayMode;
  theme: ThemePalette;
  gesture: GestureKind;
  isPlaying: boolean;
  getAudioMetrics: () => AudioMetrics;
}

const RIBBON_COUNT = 380;

const RIBBON_VERTEX = /* glsl */ `
  attribute float aAlpha;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uScale;
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vColor = aColor;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mvPos.z);
    gl_PointSize = clamp((uScale * uPixelRatio * 200.0) / dist, 1.5, 42.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const RIBBON_FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying vec3 vColor;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float glow = exp(-d * 6.5);
    gl_FragColor = vec4(vColor * 1.35, glow * vAlpha);
  }
`;

export function AuroraRibbon({
  mode,
  theme,
  gesture,
  isPlaying,
  getAudioMetrics,
}: AuroraRibbonProps) {
  const { gl } = useThree();
  const pointsRef = useRef<THREE.Points>(null);

  const uniforms = useMemo(
    () => ({
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
      uScale: { value: 0.34 },
    }),
    [gl]
  );

  const { positions, colors, alphas, seeds } = useMemo(() => {
    const pos = new Float32Array(RIBBON_COUNT * 3);
    const col = new Float32Array(RIBBON_COUNT * 3);
    const alp = new Float32Array(RIBBON_COUNT);
    const s = new Float32Array(RIBBON_COUNT);

    const c1 = new THREE.Color(theme.ribbonColor1);
    const c2 = new THREE.Color(theme.ribbonColor2);

    for (let i = 0; i < RIBBON_COUNT; i += 1) {
      const strand = i % 2;
      const t = (i / RIBBON_COUNT);
      s[i] = t;

      const mixColor = c1.clone().lerp(c2, strand === 0 ? t : 1 - t);
      col[i * 3] = mixColor.r;
      col[i * 3 + 1] = mixColor.g;
      col[i * 3 + 2] = mixColor.b;

      alp[i] = Math.sin(t * Math.PI) * 0.72;
    }

    return { positions: pos, colors: col, alphas: alp, seeds: s };
  }, [theme.ribbonColor1, theme.ribbonColor2]);

  useFrame((state) => {
    if (!pointsRef.current) return;
    const t = state.clock.getElapsedTime();
    const metrics = getAudioMetrics();
    const energy = isPlaying ? metrics.mid + metrics.high * 0.5 : 0;
    uniforms.uScale.value = gesture === 'heart' ? 0.44 : 0.32 + energy * 0.16;

    const attr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    const alphaAttr = pointsRef.current.geometry.attributes.aAlpha as THREE.BufferAttribute;
    const alphaArr = alphaAttr.array as Float32Array;

    const heartMode = gesture === 'heart';
    const spreadScale = mode === 'float' ? 1.55 : 1;

    for (let i = 0; i < RIBBON_COUNT; i += 1) {
      const idx = i * 3;
      const strand = i % 2;
      const progress = (seeds[i] + t * 0.085) % 1;

      if (heartMode) {
        // Parametric 3D heart constellation orbiting tree
        const a = progress * Math.PI * 2 + strand * Math.PI * 0.05;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy =
          13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
        const scale = 0.34;
        arr[idx] = hx * scale;
        arr[idx + 1] = hy * scale + 1.2;
        arr[idx + 2] = Math.sin(a * 3 + t * 1.5) * 1.6;
        alphaArr[i] = 0.85;
      } else {
        const y = (progress - 0.5) * TREE_HEIGHT * 0.98;
        const r =
          ((1 - progress) * TREE_RADIUS * 1.09 + 0.55) * spreadScale +
          Math.sin(t * 2 + progress * 12) * 0.16;
        const angle = progress * Math.PI * 7 + strand * Math.PI - t * 0.35;
        arr[idx] = Math.cos(angle) * r;
        arr[idx + 1] = y;
        arr[idx + 2] = Math.sin(angle) * r;
        alphaArr[i] = Math.sin(progress * Math.PI) * (mode === 'tree' ? 0.72 : 0.4);
      }
    }

    attr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
        <bufferAttribute attach="attributes-aAlpha" args={[alphas, 1]} />
      </bufferGeometry>
      <shaderMaterial
        vertexShader={RIBBON_VERTEX}
        fragmentShader={RIBBON_FRAGMENT}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}
