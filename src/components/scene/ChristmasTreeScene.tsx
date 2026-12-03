import { useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls, Stars } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import type { ThemePalette } from '../../config/themes';
import type {
  AudioMetrics,
  GiftConfig,
  HandTrackerState,
  LocalPhoto,
  TreeDisplayMode,
} from '../../types/gift';
import { AuroraRibbon } from './AuroraRibbon';
import { MeteorShower } from './MeteorShower';
import { NightAtmosphere } from './NightAtmosphere';
import { PhotoOrbitRing } from './PhotoOrbitRing';
import { StarlightTree } from './StarlightTree';
import { TreeOrnaments } from './TreeOrnaments';

interface ChristmasTreeSceneProps {
  config: GiftConfig;
  theme: ThemePalette;
  mode: TreeDisplayMode;
  isPlaying: boolean;
  isBursting: boolean;
  isLite: boolean;
  shakePulse: number;
  meteorBurstPulse: number;
  handState: HandTrackerState;
  localPhotos: LocalPhoto[];
  getAudioMetrics: () => AudioMetrics;
  onRegisterCapture: (fn: (() => string | null) | null) => void;
}

function SnapshotBridge({
  onRegisterCapture,
}: {
  onRegisterCapture: (fn: (() => string | null) | null) => void;
}) {
  const { gl, scene, camera } = useThree();
  const fnRef = useRef<() => string | null>(() => null);

  fnRef.current = () => {
    try {
      gl.render(scene, camera);
      return gl.domElement.toDataURL('image/png');
    } catch {
      return null;
    }
  };

  useEffect(() => {
    onRegisterCapture(() => fnRef.current());
    return () => onRegisterCapture(null);
  }, [onRegisterCapture]);

  return null;
}

function ResponsiveCameraSetup() {
  const { camera, size } = useThree();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    const aspect = size.width / Math.max(1, size.height);
    if (aspect < 1) {
      camera.position.set(0, 1.8, Math.min(34, 21 / Math.max(0.56, aspect)));
    } else {
      camera.position.set(0, 1.5, 22);
    }
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  return null;
}

function RotatingTreeAssembly({
  config,
  theme,
  mode,
  isPlaying,
  isBursting,
  handState,
  localPhotos,
  getAudioMetrics,
}: Omit<
  ChristmasTreeSceneProps,
  'isLite' | 'shakePulse' | 'meteorBurstPulse' | 'onRegisterCapture'
>) {
  const groupRef = useRef<THREE.Group>(null);
  const pauseRotationRef = useRef(false);

  useFrame((_, delta) => {
    if (groupRef.current && mode === 'tree' && !pauseRotationRef.current) {
      groupRef.current.rotation.y += delta * 0.12;
    }
  });

  return (
    <group ref={groupRef} rotation={[0, -Math.PI / 4, 0]}>
      <StarlightTree
        mode={mode}
        theme={theme}
        particleCount={config.particleCount}
        particleColor1={config.particleColor1}
        particleColor2={config.particleColor2}
        isBursting={isBursting}
        gesture={handState.gesture}
        isPlaying={isPlaying}
        getAudioMetrics={getAudioMetrics}
      />
      <AuroraRibbon
        mode={mode}
        theme={theme}
        gesture={handState.gesture}
        isPlaying={isPlaying}
        getAudioMetrics={getAudioMetrics}
      />
      <TreeOrnaments
        mode={mode}
        boxCount={config.boxCount}
        bellCount={config.bellCount}
        boxColor1={config.boxColor1}
        boxColor2={config.boxColor2}
        bellColor={config.bellColor}
        isBursting={isBursting}
        gesture={handState.gesture}
        isPlaying={isPlaying}
        getAudioMetrics={getAudioMetrics}
      />
      <PhotoOrbitRing
        theme={theme}
        localPhotos={localPhotos}
        handState={handState}
        onPauseRotationChange={(paused) => {
          pauseRotationRef.current = paused;
        }}
      />
    </group>
  );
}

export function ChristmasTreeScene({
  config,
  theme,
  mode,
  isPlaying,
  isBursting,
  isLite,
  shakePulse,
  meteorBurstPulse,
  handState,
  localPhotos,
  getAudioMetrics,
  onRegisterCapture,
}: ChristmasTreeSceneProps) {
  const cursorX = handState.pointerX * 2 - 1;
  const cursorY = -(handState.pointerY * 2) + 1;

  return (
    <div
      className="w-full h-full relative select-none"
      style={{ background: theme.bgGradient }}
    >
      <Canvas
        dpr={isLite ? [1, 1.25] : [1, 2]}
        camera={{ position: [0, 1.5, 22], fov: 45, near: 0.1, far: 160 }}
        gl={{
          antialias: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.15,
        }}
      >
        <SnapshotBridge onRegisterCapture={onRegisterCapture} />
        <ResponsiveCameraSetup />

        <color attach="background" args={[theme.bgColor]} />
        <fog attach="fog" args={[theme.bgColor, 16, 58]} />

        {/* Balanced cinematic lighting */}
        <ambientLight intensity={0.35} color="#c9d6ff" />
        <pointLight position={[10, 4, 10]} intensity={12} distance={42} decay={2} color="#ff9d6b" />
        <pointLight position={[-10, 6, -8]} intensity={8} distance={36} decay={2} color="#9fb8ff" />

        {/* Procedural reflections for metallic gift boxes, baubles & gold frames */}
        <Environment resolution={256}>
          <group>
            <Lightformer
              form="circle"
              intensity={3.0}
              position={[0, 5, 9]}
              scale={[8, 5, 1]}
              color="#ffd9a0"
            />
            <Lightformer
              form="circle"
              intensity={1.3}
              position={[-8, 3, -6]}
              rotation-y={Math.PI / 3}
              scale={[6, 4, 1]}
              color="#8fb4ff"
            />
            <Lightformer
              form="ring"
              intensity={0.9}
              position={[0, 9, 0]}
              rotation-x={Math.PI / 2}
              scale={[8, 8, 1]}
              color="#fff4e0"
            />
            <Lightformer
              intensity={0.5}
              position={[0, -6, 0]}
              rotation-x={-Math.PI / 2}
              scale={[10, 10, 1]}
              color="#38507a"
            />
          </group>
        </Environment>

        <RotatingTreeAssembly
          config={config}
          theme={theme}
          mode={mode}
          isPlaying={isPlaying}
          isBursting={isBursting}
          handState={handState}
          localPhotos={localPhotos}
          getAudioMetrics={getAudioMetrics}
        />

        <NightAtmosphere
          theme={theme}
          snowCount={isLite ? 450 : 1400}
          shakePulse={shakePulse}
        />

        <MeteorShower
          theme={theme}
          gesture={handState.gesture}
          meteorBurstPulse={meteorBurstPulse}
        />

        <Stars
          radius={110}
          depth={50}
          count={isLite ? 1500 : 4000}
          factor={3.5}
          saturation={0}
          fade
          speed={0.6}
        />

        {!isLite && (
          <EffectComposer enableNormalPass={false}>
            <Bloom
              luminanceThreshold={0.32}
              mipmapBlur
              intensity={0.85}
              radius={0.65}
            />
            <Vignette eskil={false} offset={0.18} darkness={0.78} />
          </EffectComposer>
        )}

        <OrbitControls
          makeDefault
          enableZoom
          enablePan={false}
          enableRotate
          maxDistance={46}
          minDistance={8}
          maxPolarAngle={Math.PI * 0.55}
          enableDamping
          dampingFactor={0.07}
        />

        {/* Webcam hand cursor reticle */}
        {handState.enabled && handState.isPresent && (
          <mesh position={[cursorX * 10, cursorY * 10, 5]}>
            <ringGeometry args={[0.11, 0.145, 32]} />
            <meshBasicMaterial
              color={
                handState.gesture === 'pinch'
                  ? theme.accentSecondary
                  : handState.gesture === 'heart'
                    ? '#ff7ab8'
                    : theme.accentPrimary
              }
            />
          </mesh>
        )}
      </Canvas>
    </div>
  );
}
