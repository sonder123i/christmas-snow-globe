import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import { TREE_HEIGHT } from './StarlightTree';

interface NightAtmosphereProps {
  theme: ThemePalette;
  snowCount: number;
  shakePulse: number;
}

const HALO_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    float dist = length(vUv - vec2(0.5)) * 2.0;
    if (dist > 1.0) discard;

    // Soft glowing pool peaking gently around the tree base skirt, fading cleanly to 0 at edges
    float outerFade = pow(1.0 - smoothstep(0.18, 1.0, dist), 1.8);
    float ringBand = smoothstep(0.06, 0.32, dist) * (1.0 - smoothstep(0.32, 0.96, dist));
    float alpha = (outerFade * 0.42 + ringBand * 0.58) * uOpacity;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

export function NightAtmosphere({ theme, snowCount, shakePulse }: NightAtmosphereProps) {
  const haloMatRef = useRef<THREE.ShaderMaterial>(null);
  const snowRef = useRef<THREE.Points>(null);
  const blizzardBoostRef = useRef(0);

  const groundY = -TREE_HEIGHT / 2 - 0.3;
  const maxRadius = 26;
  const topY = 16;
  const floorY = -8.5;

  const haloUniforms = useMemo(
    () => ({
      uColor: { value: new THREE.Color(theme.haloColor) },
      uOpacity: { value: 0.45 },
    }),
    []
  );

  useEffect(() => {
    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uColor.value.set(theme.haloColor);
    }
  }, [theme.haloColor]);

  const { positions, flakes } = useMemo(() => {
    const pos = new Float32Array(snowCount * 3);
    const meta: Array<{ speed: number; phase: number; amp: number }> = [];

    for (let i = 0; i < snowCount; i += 1) {
      const r = Math.sqrt(Math.random()) * maxRadius;
      const angle = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(angle) * r;
      pos[i * 3 + 1] = floorY + Math.random() * (topY - floorY);
      pos[i * 3 + 2] = Math.sin(angle) * r;

      meta.push({
        speed: 0.65 + Math.random() * 1.25,
        phase: Math.random() * Math.PI * 2,
        amp: 0.16 + Math.random() * 0.55,
      });
    }

    return { positions: pos, flakes: meta };
  }, [snowCount]);

  useEffect(() => {
    if (shakePulse > 0) {
      blizzardBoostRef.current = 1.0;
    }
  }, [shakePulse]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();

    if (haloMatRef.current) {
      haloMatRef.current.uniforms.uOpacity.value = 0.42 + Math.sin(t * 1.2) * 0.08;
    }

    if (blizzardBoostRef.current > 0) {
      blizzardBoostRef.current = Math.max(0, blizzardBoostRef.current - dt * 0.45);
    }

    if (snowRef.current) {
      const attr = snowRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const speedMult = 1 + blizzardBoostRef.current * 3.8;
      const swirlBoost = blizzardBoostRef.current * 3.2;

      for (let i = 0; i < snowCount; i += 1) {
        const idx = i * 3;
        arr[idx + 1] -= flakes[i].speed * speedMult * dt;
        arr[idx] +=
          (Math.sin(t * 0.8 + flakes[i].phase) * flakes[i].amp +
            swirlBoost * Math.cos(t * 2 + flakes[i].phase)) *
          dt;
        arr[idx + 2] +=
          (Math.cos(t * 0.6 + flakes[i].phase) * flakes[i].amp +
            swirlBoost * Math.sin(t * 2 + flakes[i].phase)) *
          dt;

        if (arr[idx + 1] < floorY) {
          const r = Math.sqrt(Math.random()) * maxRadius;
          const a = Math.random() * Math.PI * 2;
          arr[idx] = Math.cos(a) * r;
          arr[idx + 1] = topY;
          arr[idx + 2] = Math.sin(a) * r;
        }
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Seamless soft radial ground halo & tree trunk */}
      <group position={[0, groundY, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <planeGeometry args={[28, 28]} />
          <shaderMaterial
            ref={haloMatRef}
            vertexShader={HALO_VERTEX}
            fragmentShader={HALO_FRAGMENT}
            uniforms={haloUniforms}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.55, 0.85, 2.4, 12]} />
          <meshStandardMaterial color="#4a2f1d" roughness={0.85} metalness={0.05} />
        </mesh>
      </group>

      {/* Full-screen drifting snow particles */}
      <points ref={snowRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.14}
          color={theme.snowTint}
          transparent
          opacity={0.85}
          sizeAttenuation
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </group>
  );
}
