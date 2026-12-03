import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import type { HandTrackerState, LocalPhoto } from '../../types/gift';

interface PhotoOrbitRingProps {
  theme: ThemePalette;
  localPhotos: LocalPhoto[];
  handState: HandTrackerState;
  onPauseRotationChange: (paused: boolean) => void;
}

function createDefaultCardTexture(
  label: string,
  bg: string,
  accent: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 36, 256, 256, 360);
    grad.addColorStop(0, bg);
    grad.addColorStop(1, '#0c1120');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Ornamental inner border
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 7;
    ctx.strokeRect(22, 22, 468, 468);

    // Dashed celestial rings
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(256, 256, 152, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(256, 256, 112, 0, Math.PI * 2);
    ctx.stroke();

    // Corner stars
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = accent;
    ctx.font = '28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [sx, sy] of [
      [58, 58],
      [454, 58],
      [58, 454],
      [454, 454],
    ]) {
      ctx.fillText('✦', sx, sy);
    }

    // Center typography
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff9ee';
    ctx.font = 'bold 38px Georgia, serif';
    ctx.fillText(label, 256, 236);

    ctx.fillStyle = accent;
    ctx.font = 'bold 20px Georgia, serif';
    ctx.fillText('WINTER KEEPSAKE', 256, 294);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

interface OrbitItem {
  key: string;
  url?: string;
  defaultMeta?: { label: string; bg: string; accent: string };
  initialPos: THREE.Vector3;
  rotation: THREE.Euler;
}

function OrbitPhotoCard({
  item,
  index,
  isZoomed,
  onToggleZoom,
  onHoverChange,
}: {
  item: OrbitItem;
  index: number;
  isZoomed: boolean;
  onToggleZoom: (index: number) => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const defaultTexture = useMemo(() => {
    if (!item.defaultMeta) return null;
    return createDefaultCardTexture(
      item.defaultMeta.label,
      item.defaultMeta.bg,
      item.defaultMeta.accent
    );
  }, [item.defaultMeta]);

  const [uploadedTexture, setUploadedTexture] = useState<THREE.Texture | null>(null);
  const [hovered, setHovered] = useState(false);

  useEffect(() => {
    return () => {
      defaultTexture?.dispose();
    };
  }, [defaultTexture]);

  useEffect(() => {
    if (!item.url) {
      setUploadedTexture(null);
      return;
    }
    let active = true;
    const loader = new THREE.TextureLoader();
    loader.load(item.url, (loaded) => {
      if (!active) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.needsUpdate = true;
      setUploadedTexture(loaded);
    });
    return () => {
      active = false;
    };
  }, [item.url]);

  useEffect(() => {
    return () => {
      uploadedTexture?.dispose();
    };
  }, [uploadedTexture]);

  useEffect(() => {
    if (!hovered) return;
    document.body.style.cursor = 'pointer';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hovered]);

  const activeTexture = item.url ? uploadedTexture : defaultTexture;

  return (
    <group
      name="photo_card"
      position={item.initialPos}
      rotation={item.rotation}
      userData={{ index }}
      onClick={(e) => {
        e.stopPropagation();
        onToggleZoom(index);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHoverChange(true);
      }}
      onPointerOut={() => {
        setHovered(false);
        onHoverChange(false);
      }}
    >
      {/* Front & back single-sided planes so text is never mirrored from behind */}
      <mesh position={[0, 0, 0.012]}>
        <planeGeometry args={[1.08, 1.08]} />
        {activeTexture ? (
          <meshBasicMaterial
            key={`tex-f-${item.key}`}
            map={activeTexture}
            side={THREE.FrontSide}
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial
            key={`blank-f-${item.key}`}
            color="#1e2745"
            side={THREE.FrontSide}
          />
        )}
      </mesh>
      <mesh position={[0, 0, -0.012]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[1.08, 1.08]} />
        {activeTexture ? (
          <meshBasicMaterial
            key={`tex-b-${item.key}`}
            map={activeTexture}
            side={THREE.FrontSide}
            toneMapped={false}
          />
        ) : (
          <meshBasicMaterial
            key={`blank-b-${item.key}`}
            color="#1e2745"
            side={THREE.FrontSide}
          />
        )}
      </mesh>

      {/* Beveled gold picture frame */}
      <group>
        <mesh position={[0, 0.58, 0]}>
          <boxGeometry args={[1.26, 0.1, 0.05]} />
          <meshStandardMaterial
            color={hovered || isZoomed ? '#ffe89b' : '#ffd700'}
            emissive={hovered || isZoomed ? '#ffd98a' : '#8a6b24'}
            emissiveIntensity={hovered || isZoomed ? 0.55 : 0.25}
            metalness={0.92}
            roughness={0.2}
            envMapIntensity={2}
          />
        </mesh>
        <mesh position={[0, -0.58, 0]}>
          <boxGeometry args={[1.26, 0.1, 0.05]} />
          <meshStandardMaterial
            color={hovered || isZoomed ? '#ffe89b' : '#ffd700'}
            emissive={hovered || isZoomed ? '#ffd98a' : '#8a6b24'}
            emissiveIntensity={hovered || isZoomed ? 0.55 : 0.25}
            metalness={0.92}
            roughness={0.2}
            envMapIntensity={2}
          />
        </mesh>
        <mesh position={[-0.58, 0, 0]}>
          <boxGeometry args={[0.1, 1.08, 0.05]} />
          <meshStandardMaterial
            color={hovered || isZoomed ? '#ffe89b' : '#ffd700'}
            emissive={hovered || isZoomed ? '#ffd98a' : '#8a6b24'}
            emissiveIntensity={hovered || isZoomed ? 0.55 : 0.25}
            metalness={0.92}
            roughness={0.2}
            envMapIntensity={2}
          />
        </mesh>
        <mesh position={[0.58, 0, 0]}>
          <boxGeometry args={[0.1, 1.08, 0.05]} />
          <meshStandardMaterial
            color={hovered || isZoomed ? '#ffe89b' : '#ffd700'}
            emissive={hovered || isZoomed ? '#ffd98a' : '#8a6b24'}
            emissiveIntensity={hovered || isZoomed ? 0.55 : 0.25}
            metalness={0.92}
            roughness={0.2}
            envMapIntensity={2}
          />
        </mesh>
      </group>
    </group>
  );
}

export function PhotoOrbitRing({
  theme,
  localPhotos,
  handState,
  onPauseRotationChange,
}: PhotoOrbitRingProps) {
  const { camera } = useThree();
  const groupRef = useRef<THREE.Group>(null);
  const [clickedIndex, setClickedIndex] = useState<number>(-1);
  const [hoveredCount, setHoveredCount] = useState(0);
  const pinchIndexRef = useRef<number>(-1);

  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const pointerNdc = useMemo(() => new THREE.Vector2(), []);
  const tempForward = useMemo(() => new THREE.Vector3(), []);
  const tempLook = useMemo(() => new THREE.Object3D(), []);
  const tempWorldQuat = useMemo(() => new THREE.Quaternion(), []);
  const tempTargetPos = useMemo(() => new THREE.Vector3(), []);
  const tempTargetEuler = useMemo(() => new THREE.Euler(), []);

  useEffect(() => {
    onPauseRotationChange(hoveredCount > 0 || clickedIndex !== -1);
  }, [hoveredCount, clickedIndex, onPauseRotationChange]);

  const defaultMetas = useMemo(
    () => [
      { label: 'CHRISTMAS 01', bg: '#22315c', accent: theme.accentPrimary },
      { label: 'CHRISTMAS 02', bg: '#4e1d2b', accent: theme.accentSecondary },
      { label: 'CHRISTMAS 03', bg: '#1e3959', accent: theme.iceAccent },
      { label: 'CHRISTMAS 04', bg: '#1a422f', accent: '#8ef0b2' },
      { label: 'CHRISTMAS 05', bg: '#22315c', accent: theme.accentPrimary },
      { label: 'CHRISTMAS 06', bg: '#4e1d2b', accent: theme.accentSecondary },
      { label: 'CHRISTMAS 07', bg: '#1e3959', accent: theme.iceAccent },
      { label: 'CHRISTMAS 08', bg: '#1a422f', accent: '#8ef0b2' },
    ],
    [theme.accentPrimary, theme.accentSecondary, theme.iceAccent]
  );

  const orbitItems = useMemo<OrbitItem[]>(() => {
    const useUploaded = localPhotos.length > 0;
    const count = useUploaded ? localPhotos.length : defaultMetas.length;

    return Array.from({ length: count }, (_, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      const radius = 8.4;
      const yOffset = Math.sin(idx * 1.9) * 3.4;
      const initialPos = new THREE.Vector3(
        Math.sin(angle) * radius,
        yOffset,
        Math.cos(angle) * radius
      );
      const rotation = new THREE.Euler(0, angle + Math.PI, 0);

      if (useUploaded) {
        const p = localPhotos[idx];
        return {
          key: p.id || `photo-${idx}`,
          url: p.url,
          initialPos,
          rotation,
        };
      }

      return {
        key: `default-${idx}-${theme.id}`,
        defaultMeta: defaultMetas[idx],
        initialPos,
        rotation,
      };
    });
  }, [localPhotos, defaultMetas, theme.id]);

  useEffect(() => {
    setClickedIndex(-1);
  }, [orbitItems.length]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;
    const dt = Math.min(delta, 0.05);

    if (handState.enabled && handState.isPresent) {
      pointerNdc.set(handState.pointerX * 2 - 1, -(handState.pointerY * 2) + 1);
      raycaster.setFromCamera(pointerNdc, camera);
      const cards = groupRef.current.children.filter((c) => c.name === 'photo_card');
      const hits = raycaster.intersectObjects(cards, true);
      if (hits.length > 0 && handState.gesture === 'pinch' && pinchIndexRef.current === -1) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && obj.name !== 'photo_card') obj = obj.parent;
        const parsed = obj ? Number(obj.userData.index) : NaN;
        if (!Number.isNaN(parsed)) pinchIndexRef.current = parsed;
      }
      if (handState.gesture !== 'pinch') {
        pinchIndexRef.current = -1;
      }
    } else {
      pinchIndexRef.current = -1;
    }

    const activeIdx = pinchIndexRef.current !== -1 ? pinchIndexRef.current : clickedIndex;

    groupRef.current.children.forEach((child, idx) => {
      if (child.name !== 'photo_card') return;
      const datum = orbitItems[idx];
      if (!datum) return;

      const isZoomed = idx === activeIdx;
      let targetScale = 1;

      if (isZoomed) {
        tempForward.set(0, 0, -5.2).applyQuaternion(camera.quaternion);
        const worldTarget = camera.position.clone().add(tempForward);
        tempTargetPos.copy(groupRef.current!.worldToLocal(worldTarget));

        const localWorldPos = groupRef.current!.localToWorld(tempTargetPos.clone());
        tempLook.position.copy(localWorldPos);
        tempLook.lookAt(camera.position);
        groupRef.current!.getWorldQuaternion(tempWorldQuat);
        const localQuat = tempWorldQuat.clone().invert().multiply(tempLook.quaternion);
        tempTargetEuler.setFromQuaternion(localQuat);
        targetScale = 2.55;
      } else {
        tempTargetPos.copy(datum.initialPos);
        tempTargetPos.y += Math.sin(state.clock.elapsedTime * 1.1 + idx) * 0.14;
        tempTargetEuler.copy(datum.rotation);
      }

      child.position.lerp(tempTargetPos, dt * 5.2);

      let ry = tempTargetEuler.y;
      if (Math.abs(child.rotation.y - ry) > Math.PI) {
        if (ry > child.rotation.y) child.rotation.y += Math.PI * 2;
        else child.rotation.y -= Math.PI * 2;
      }
      child.rotation.x = THREE.MathUtils.lerp(child.rotation.x, tempTargetEuler.x, dt * 5.2);
      child.rotation.y = THREE.MathUtils.lerp(child.rotation.y, ry, dt * 5.2);
      child.rotation.z = THREE.MathUtils.lerp(child.rotation.z, tempTargetEuler.z, dt * 5.2);

      const s = THREE.MathUtils.lerp(child.scale.x, targetScale, dt * 5.2);
      child.scale.setScalar(s);
    });
  });

  const handleToggleZoom = (idx: number) => {
    setClickedIndex((prev) => (prev === idx ? -1 : idx));
  };

  const handleHoverChange = (isHovered: boolean) => {
    setHoveredCount((c) => Math.max(0, c + (isHovered ? 1 : -1)));
  };

  return (
    <group ref={groupRef}>
      {orbitItems.map((item, idx) => (
        <OrbitPhotoCard
          key={item.key}
          item={item}
          index={idx}
          isZoomed={clickedIndex === idx}
          onToggleZoom={handleToggleZoom}
          onHoverChange={handleHoverChange}
        />
      ))}
    </group>
  );
}
