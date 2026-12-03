import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { AudioMetrics, GestureKind, TreeDisplayMode } from '../../types/gift';
import { TREE_HEIGHT, TREE_RADIUS } from './StarlightTree';

interface TreeOrnamentsProps {
  mode: TreeDisplayMode;
  boxCount: number;
  bellCount: number;
  boxColor1: string;
  boxColor2: string;
  bellColor: string;
  isBursting: boolean;
  gesture: GestureKind;
  isPlaying: boolean;
  getAudioMetrics: () => AudioMetrics;
}

interface OrnamentDatum {
  treePos: THREE.Vector3;
  floatPos: THREE.Vector3;
  explosionDir: THREE.Vector3;
  currentPos: THREE.Vector3;
  variant: 1 | 2;
  baseScale: number;
  rotation: THREE.Euler;
}

function generateOrnaments(count: number, scaleMin: number, scaleRange: number): OrnamentDatum[] {
  return Array.from({ length: count }, () => {
    const y = Math.random() * TREE_HEIGHT - TREE_HEIGHT / 2;
    const r = (1 - (y + TREE_HEIGHT / 2) / TREE_HEIGHT) * TREE_RADIUS * (0.6 + Math.random() * 0.6);
    const angle = Math.random() * Math.PI * 2;

    const treePos = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
    const floatPos = new THREE.Vector3(
      (Math.random() - 0.5) * 25,
      (Math.random() - 0.5) * 20,
      (Math.random() - 0.5) * 20
    );
    const explosionDir = new THREE.Vector3(
      Math.random() - 0.5,
      Math.random() - 0.5,
      Math.random() - 0.5
    ).normalize();

    return {
      treePos,
      floatPos,
      explosionDir,
      currentPos: treePos.clone(),
      variant: Math.random() > 0.5 ? 1 : 2,
      baseScale: scaleMin + Math.random() * scaleRange,
      rotation: new THREE.Euler(
        Math.random() * Math.PI,
        Math.random() * Math.PI,
        Math.random() * Math.PI
      ),
    };
  });
}

export function TreeOrnaments({
  mode,
  boxCount,
  bellCount,
  boxColor1,
  boxColor2,
  bellColor,
  isBursting,
  gesture,
  isPlaying,
  getAudioMetrics,
}: TreeOrnamentsProps) {
  const boxRef = useRef<THREE.InstancedMesh>(null);
  const bellRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  const boxes = useMemo(() => generateOrnaments(boxCount, 0.2, 0.3), [boxCount]);
  const bells = useMemo(() => generateOrnaments(bellCount, 0.2, 0.2), [bellCount]);

  useLayoutEffect(() => {
    if (!boxRef.current || boxCount === 0) return;
    boxes.forEach((item, idx) => {
      tempColor.set(item.variant === 1 ? boxColor1 : boxColor2);
      boxRef.current!.setColorAt(idx, tempColor);
    });
    if (boxRef.current.instanceColor) {
      boxRef.current.instanceColor.needsUpdate = true;
    }
  }, [boxes, boxCount, boxColor1, boxColor2, tempColor]);

  useLayoutEffect(() => {
    if (!bellRef.current || bellCount === 0) return;
    tempColor.set(bellColor);
    bells.forEach((_, idx) => {
      bellRef.current!.setColorAt(idx, tempColor);
    });
    if (bellRef.current.instanceColor) {
      bellRef.current.instanceColor.needsUpdate = true;
    }
  }, [bells, bellCount, bellColor, tempColor]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.getElapsedTime();
    const metrics = getAudioMetrics();
    const energy = isPlaying ? metrics.average : 0.04;
    const exploding = isBursting || gesture === 'open' || gesture === 'heart';
    const burstDist = gesture === 'heart' ? 8.5 : 10;
    const speed = exploding ? 4 * dt : 2 * dt;

    if (boxRef.current && boxCount > 0) {
      boxes.forEach((item, idx) => {
        const target = mode === 'tree' ? item.treePos : item.floatPos;
        let tx = target.x;
        let ty = target.y;
        let tz = target.z;
        if (exploding) {
          const boost = 1 + energy * 0.5;
          tx += item.explosionDir.x * burstDist * boost;
          ty += item.explosionDir.y * burstDist * boost;
          tz += item.explosionDir.z * burstDist * boost;
        }
        item.currentPos.x += (tx - item.currentPos.x) * speed;
        item.currentPos.y += (ty - item.currentPos.y) * speed;
        item.currentPos.z += (tz - item.currentPos.z) * speed;

        dummy.position.copy(item.currentPos);
        dummy.rotation.set(item.rotation.x + t * 0.22, item.rotation.y + t * 0.22, item.rotation.z);
        dummy.scale.setScalar(item.baseScale * (1 + energy * 0.5));
        dummy.updateMatrix();
        boxRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      boxRef.current.instanceMatrix.needsUpdate = true;
    }

    if (bellRef.current && bellCount > 0) {
      bells.forEach((item, idx) => {
        const target = mode === 'tree' ? item.treePos : item.floatPos;
        let tx = target.x;
        let ty = target.y;
        let tz = target.z;
        if (exploding) {
          const boost = 1 + energy * 0.5;
          tx += item.explosionDir.x * burstDist * boost;
          ty += item.explosionDir.y * burstDist * boost;
          tz += item.explosionDir.z * burstDist * boost;
        }
        item.currentPos.x += (tx - item.currentPos.x) * speed;
        item.currentPos.y += (ty - item.currentPos.y) * speed;
        item.currentPos.z += (tz - item.currentPos.z) * speed;

        dummy.position.copy(item.currentPos);
        dummy.rotation.set(item.rotation.x, item.rotation.y + t * 0.15, item.rotation.z);
        dummy.scale.setScalar(item.baseScale * (1 + energy * 0.55));
        dummy.updateMatrix();
        bellRef.current!.setMatrixAt(idx, dummy.matrix);
      });
      bellRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {boxCount > 0 && (
        <instancedMesh
          key={`boxes-${boxCount}`}
          ref={boxRef}
          args={[undefined, undefined, boxCount]}
        >
          <boxGeometry args={[1, 1, 1]} />
          <meshStandardMaterial metalness={0.65} roughness={0.2} envMapIntensity={1.6} />
        </instancedMesh>
      )}
      {bellCount > 0 && (
        <instancedMesh
          key={`bells-${bellCount}`}
          ref={bellRef}
          args={[undefined, undefined, bellCount]}
        >
          <sphereGeometry args={[0.6, 16, 16]} />
          <meshStandardMaterial
            color={bellColor}
            metalness={1}
            roughness={0.09}
            envMapIntensity={2.1}
          />
        </instancedMesh>
      )}
    </group>
  );
}
