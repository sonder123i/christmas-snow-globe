import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';

export function PostEffects() {
  return (
    <EffectComposer enableNormalPass={false}>
      <Bloom
        luminanceThreshold={0.32}
        mipmapBlur
        intensity={0.85}
        radius={0.65}
      />
      <Vignette eskil={false} offset={0.18} darkness={0.78} />
    </EffectComposer>
  );
}

export default PostEffects;
