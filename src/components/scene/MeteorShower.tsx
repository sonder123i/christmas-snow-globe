import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import type { GestureKind } from '../../types/gift';

interface MeteorShowerProps {
  theme: ThemePalette;
  gesture: GestureKind;
  meteorBurstPulse: number;
}

interface MeteorState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  delay: number;
  length: number;
}

const METEOR_COUNT = 12;

function spawnMeteor(intense: boolean): MeteorState {
  const startX = (Math.random() - 0.15) * 38;
  const startY = 10 + Math.random() * 14;
  const startZ = -14 - Math.random() * 16;
  const speed = intense ? 18 + Math.random() * 10 : 12 + Math.random() * 6;
  return {
    x: startX,
    y: startY,
    z: startZ,
    vx: -speed * 0.92,
    vy: -speed * 0.52,
    life: 0,
    maxLife: 0.9 + Math.random() * 0.7,
    delay: intense ? Math.random() * 0.45 : Math.random() * 6.5,
    length: 1.8 + Math.random() * 1.4,
  };
}

export function MeteorShower({ theme, gesture, meteorBurstPulse }: MeteorShowerProps) {
  const linesRef = useRef<THREE.LineSegments>(null);
  const boostTimerRef = useRef(0);

  const meteors = useMemo(
    () => Array.from({ length: METEOR_COUNT }, () => spawnMeteor(false)),
    []
  );

  const positions = useMemo(() => new Float32Array(METEOR_COUNT * 2 * 3), []);

  useEffect(() => {
    if (meteorBurstPulse > 0 || gesture === 'heart') {
      boostTimerRef.current = 4.5;
      meteors.forEach((m, idx) => {
        if (idx < 9) {
          Object.assign(m, spawnMeteor(true));
        }
      });
    }
  }, [meteorBurstPulse, gesture, meteors]);

  useFrame((_, delta) => {
    if (!linesRef.current) return;
    const dt = Math.min(delta, 0.05);
    const intense = gesture === 'heart' || boostTimerRef.current > 0;
    if (boostTimerRef.current > 0) {
      boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
    }

    const attr = linesRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;

    for (let i = 0; i < METEOR_COUNT; i += 1) {
      const m = meteors[i];
      const base = i * 6;

      if (m.delay > 0) {
        m.delay -= dt;
        arr[base] = 999;
        arr[base + 1] = 999;
        arr[base + 2] = 999;
        arr[base + 3] = 999;
        arr[base + 4] = 999;
        arr[base + 5] = 999;
        continue;
      }

      m.life += dt;
      if (m.life >= m.maxLife) {
        Object.assign(m, spawnMeteor(intense));
        continue;
      }

      const hx = m.x + m.vx * m.life;
      const hy = m.y + m.vy * m.life;
      const hz = m.z;

      const tailRatio = Math.min(1, m.life * 2.4) * (1 - m.life / m.maxLife);
      const dirLen = Math.hypot(m.vx, m.vy);
      const tx = hx - (m.vx / dirLen) * m.length * tailRatio;
      const ty = hy - (m.vy / dirLen) * m.length * tailRatio;

      arr[base] = hx;
      arr[base + 1] = hy;
      arr[base + 2] = hz;
      arr[base + 3] = tx;
      arr[base + 4] = ty;
      arr[base + 5] = hz;
    }

    attr.needsUpdate = true;
  });

  const color = gesture === 'heart' ? theme.accentSecondary : theme.accentPrimary;

  return (
    <lineSegments ref={linesRef} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <lineBasicMaterial
        color={color}
        transparent
        opacity={0.85}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </lineSegments>
  );
}
