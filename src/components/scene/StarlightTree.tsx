import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import type { AudioMetrics, GestureKind, TreeDisplayMode } from '../../types/gift';

export const TREE_HEIGHT = 15;
export const TREE_RADIUS = 6;

interface StarlightTreeProps {
  mode: TreeDisplayMode;
  theme: ThemePalette;
  particleCount: number;
  particleColor1: string;
  particleColor2: string;
  isBursting: boolean;
  gesture: GestureKind;
  isPlaying: boolean;
  getAudioMetrics: () => AudioMetrics;
}

const STAR_VERTEX_SHADER = /* glsl */ `
  attribute float aPhase;
  attribute float aSpeed;
  attribute float aSize;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uAudio;
  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;
    float twinkle = 0.62 + 0.38 * sin(uTime * aSpeed + aPhase);
    vTwinkle = twinkle;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(1.0, -mvPosition.z);
    float musicScale = 1.0 + uAudio * (0.55 + 0.55 * step(0.85, twinkle));
    gl_PointSize = clamp((aSize * twinkle * musicScale * uPixelRatio * 260.0) / dist, 2.0, 56.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Luminous core + soft 4-point star flare
    float core = exp(-d * 9.5);
    float halo = smoothstep(0.5, 0.0, d) * 0.42;
    float crossX = exp(-abs(uv.y) * 24.0) * exp(-abs(uv.x) * 6.5);
    float crossY = exp(-abs(uv.x) * 24.0) * exp(-abs(uv.y) * 6.5);
    float flare = (crossX + crossY) * 0.65 * vTwinkle;

    float alpha = clamp(core + halo + flare, 0.0, 1.0);
    vec3 finalColor = mix(vColor, vec3(1.0), core * 0.55) * (1.2 + flare * 0.7);
    gl_FragColor = vec4(finalColor, alpha * 0.95);
  }
`;

function createTopStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const outer = 0.68;
  const inner = 0.28;
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outer : inner;
    const angle = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.18,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function StarlightTree({
  mode,
  theme,
  particleCount,
  particleColor1,
  particleColor2,
  isBursting,
  gesture,
  isPlaying,
  getAudioMetrics,
}: StarlightTreeProps) {
  const { gl } = useThree();
  const pointsRef = useRef<THREE.Points>(null);
  const starRef = useRef<THREE.Mesh>(null);
  const starLightRef = useRef<THREE.PointLight>(null);
  const strandRef = useRef<THREE.InstancedMesh>(null);

  const starGeo = useMemo(() => createTopStarGeometry(), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);
  const strandCount = 240;

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uAudio: { value: 0 },
      uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) },
    }),
    [gl]
  );

  // Build particle buffers for TREE, FLOAT, and EXPLOSION targets
  const data = useMemo(() => {
    const tree = new Float32Array(particleCount * 3);
    const current = new Float32Array(particleCount * 3);
    const scatter = new Float32Array(particleCount * 3);
    const explosion = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const phases = new Float32Array(particleCount);
    const speeds = new Float32Array(particleCount);
    const sizes = new Float32Array(particleCount);

    const c1 = new THREE.Color(particleColor1);
    const c2 = new THREE.Color(particleColor2);
    const cAccent = new THREE.Color('#fff7e6');
    const cIce = new THREE.Color(theme.iceAccent);

    for (let i = 0; i < particleCount; i += 1) {
      const y = Math.random() * TREE_HEIGHT - TREE_HEIGHT / 2;
      const ratio = 1 - (y + TREE_HEIGHT / 2) / TREE_HEIGHT;
      const r = ratio * TREE_RADIUS * Math.sqrt(Math.random());
      const angle = Math.random() * Math.PI * 2;

      const tx = Math.cos(angle) * r;
      const tz = Math.sin(angle) * r;
      tree[i * 3] = tx;
      tree[i * 3 + 1] = y;
      tree[i * 3 + 2] = tz;

      current[i * 3] = tx;
      current[i * 3 + 1] = y;
      current[i * 3 + 2] = tz;

      scatter[i * 3] = (Math.random() - 0.5) * 26;
      scatter[i * 3 + 1] = (Math.random() - 0.5) * 20;
      scatter[i * 3 + 2] = (Math.random() - 0.5) * 20;

      const ex = (Math.random() - 0.5) * 2;
      const ey = (Math.random() - 0.5) * 2;
      const ez = (Math.random() - 0.5) * 2;
      const len = Math.max(0.001, Math.hypot(ex, ey, ez));
      explosion[i * 3] = ex / len;
      explosion[i * 3 + 1] = ey / len;
      explosion[i * 3 + 2] = ez / len;

      const roll = Math.random();
      const chosen = roll < 0.6 ? c1 : roll < 0.8 ? c2 : roll < 0.92 ? cAccent : cIce;
      colors[i * 3] = chosen.r;
      colors[i * 3 + 1] = chosen.g;
      colors[i * 3 + 2] = chosen.b;

      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.8 + Math.random() * 2.5;
      sizes[i] = i % 14 === 0 ? 0.42 + Math.random() * 0.25 : 0.22 + Math.random() * 0.16;
    }

    return { tree, current, scatter, explosion, colors, phases, speeds, sizes };
  }, [particleCount, particleColor1, particleColor2, theme.iceAccent]);

  // Spiral garland lights wrapping the tree
  const strand = useMemo(() => {
    const pos = new Float32Array(strandCount * 3);
    const phases = new Float32Array(strandCount);
    const colors = new Float32Array(strandCount * 3);
    const palette = theme.strandColors.map((hex) => new THREE.Color(hex));
    const turns = 5;

    for (let i = 0; i < strandCount; i += 1) {
      const t = i / strandCount;
      const y = (t - 0.5) * (TREE_HEIGHT * 0.92);
      const radius = (1 - (y + TREE_HEIGHT / 2) / TREE_HEIGHT) * TREE_RADIUS * 1.04 + 0.15;
      const angle = t * turns * Math.PI * 2;
      pos[i * 3] = Math.cos(angle) * radius;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = Math.sin(angle) * radius;
      phases[i] = Math.random() * Math.PI * 2;

      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    return { pos, phases, colors };
  }, [strandCount, theme.strandColors]);

  useLayoutEffect(() => {
    if (!strandRef.current) return;
    for (let i = 0; i < strandCount; i += 1) {
      dummy.position.set(strand.pos[i * 3], strand.pos[i * 3 + 1], strand.pos[i * 3 + 2]);
      dummy.scale.setScalar(0.11);
      dummy.updateMatrix();
      strandRef.current.setMatrixAt(i, dummy.matrix);
      tempColor.setRGB(strand.colors[i * 3], strand.colors[i * 3 + 1], strand.colors[i * 3 + 2]);
      strandRef.current.setColorAt(i, tempColor);
    }
    strandRef.current.instanceMatrix.needsUpdate = true;
    if (strandRef.current.instanceColor) {
      strandRef.current.instanceColor.needsUpdate = true;
    }
  }, [strand, strandCount, dummy, tempColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const metrics = getAudioMetrics();
    const audioEnergy = isPlaying ? metrics.average : 0.06 * (0.5 + 0.5 * Math.sin(t * 1.4));
    const bass = isPlaying ? metrics.bass : 0;

    uniforms.uTime.value = t;
    uniforms.uAudio.value = audioEnergy;

    if (starLightRef.current) {
      starLightRef.current.intensity = 3.2 + audioEnergy * 11 + Math.sin(t * 2) * 0.8;
    }
    if (starRef.current) {
      starRef.current.rotation.y += dt * 0.85;
      const starScale = 1 + Math.sin(t * 2.4) * 0.08 + bass * 0.28;
      starRef.current.scale.setScalar(starScale);
    }

    const exploding = isBursting || gesture === 'open' || gesture === 'heart';
    const lerpSpeed = exploding ? 4.2 * dt : 2.2 * dt;
    const explosionRadius = gesture === 'heart' ? 8.5 : 10.5;

    if (pointsRef.current) {
      const attr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;

      for (let i = 0; i < particleCount; i += 1) {
        const idx = i * 3;
        let tx = mode === 'tree' ? data.tree[idx] : data.scatter[idx];
        let ty = mode === 'tree' ? data.tree[idx + 1] : data.scatter[idx + 1];
        let tz = mode === 'tree' ? data.tree[idx + 2] : data.scatter[idx + 2];

        if (exploding) {
          const boost = 1 + audioEnergy * 0.5;
          tx += data.explosion[idx] * explosionRadius * boost;
          ty += data.explosion[idx + 1] * explosionRadius * boost;
          tz += data.explosion[idx + 2] * explosionRadius * boost;
        } else if (mode === 'float') {
          ty += Math.sin(t * 0.9 + data.phases[i]) * 0.35;
          tx += Math.cos(t * 0.5 + data.phases[i]) * 0.25;
        }

        arr[idx] += (tx - arr[idx]) * lerpSpeed;
        arr[idx + 1] += (ty - arr[idx + 1]) * lerpSpeed;
        arr[idx + 2] += (tz - arr[idx + 2]) * lerpSpeed;
      }
      attr.needsUpdate = true;
    }

    // Pulse spiral garland lights in tree mode (fade down gently when floating/exploding)
    if (strandRef.current) {
      const modeScale = mode === 'tree' && !exploding ? 1 : 0.35;
      for (let i = 0; i < strandCount; i += 1) {
        const wave = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.3 + strand.phases[i]));
        const beat = 1 + audioEnergy * 1.7 * (0.5 + 0.5 * Math.sin(t * 6 + strand.phases[i] * 3));
        const glow = wave * beat * (mode === 'tree' ? 1 : 0.45);

        tempColor.setRGB(
          strand.colors[i * 3] * glow,
          strand.colors[i * 3 + 1] * glow,
          strand.colors[i * 3 + 2] * glow
        );
        strandRef.current.setColorAt(i, tempColor);

        const s = 0.11 * modeScale * (1 + audioEnergy * 0.65 * (0.5 + 0.5 * Math.sin(t * 6 + strand.phases[i])));
        dummy.position.set(strand.pos[i * 3], strand.pos[i * 3 + 1], strand.pos[i * 3 + 2]);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        strandRef.current.setMatrixAt(i, dummy.matrix);
      }
      if (strandRef.current.instanceColor) {
        strandRef.current.instanceColor.needsUpdate = true;
      }
      strandRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Top glowing starlight beacon */}
      <pointLight
        ref={starLightRef}
        position={[0, TREE_HEIGHT / 2 + 1.2, 0]}
        distance={28}
        decay={2}
        color={particleColor1}
        intensity={3.2}
      />

      <mesh
        ref={starRef}
        position={[0, TREE_HEIGHT / 2 + 0.72, 0]}
        geometry={starGeo}
      >
        <meshStandardMaterial
          color="#ffe099"
          emissive={particleColor1}
          emissiveIntensity={1.75}
          metalness={0.88}
          roughness={0.14}
          toneMapped={false}
        />
      </mesh>

      {/* Luminous GLSL Starlight Shader Particles */}
      <points ref={pointsRef} frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[data.current, 3]} />
          <bufferAttribute attach="attributes-aColor" args={[data.colors, 3]} />
          <bufferAttribute attach="attributes-aPhase" args={[data.phases, 1]} />
          <bufferAttribute attach="attributes-aSpeed" args={[data.speeds, 1]} />
          <bufferAttribute attach="attributes-aSize" args={[data.sizes, 1]} />
        </bufferGeometry>
        <shaderMaterial
          vertexShader={STAR_VERTEX_SHADER}
          fragmentShader={STAR_FRAGMENT_SHADER}
          uniforms={uniforms}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </points>

      {/* Spiral festive garland bulbs */}
      <instancedMesh ref={strandRef} args={[undefined, undefined, strandCount]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
