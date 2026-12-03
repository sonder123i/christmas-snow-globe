import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Gift, Heart, Lock, Music, SlidersHorizontal, Snowflake, Sparkles } from 'lucide-react';
import { audioEngine } from './audio/AudioEngine';
import { TopBar } from './components/hud/TopBar';
import { ChristmasTreeScene } from './components/scene/ChristmasTreeScene';
import { getPhotoVaultBaseUrl } from './config/photoVault';
import { getThemeDecorDefaults, THEMES } from './config/themes';
import { useHandGesture } from './hooks/useHandGesture';
import { useShakeDetector } from './hooks/useShakeDetector';
import type {
  GestureKind,
  GiftConfig,
  LocalPhoto,
  ThemeId,
  TreeDisplayMode,
} from './types/gift';
import {
  buildEncryptedPhotoBundleFromBlobs,
  decryptPhotoBundle,
  fetchEncryptedBundle,
  peekBundleNeedsPasscode,
  uploadEncryptedBundle,
} from './utils/encryptedPhotoShare';
import {
  deleteLocalPhoto,
  loadLocalPhotoBlobs,
  loadLocalPhotos,
  saveLocalPhoto,
} from './utils/localGallery';
import {
  buildShareUrl,
  type EncryptedBundleRef,
  readBundleRefFromLocation,
  readGiftConfigFromSearch,
} from './utils/shareCodec';

const CustomizerDrawer = lazy(() =>
  import('./components/customizer/CustomizerDrawer').then((m) => ({
    default: m.CustomizerDrawer,
  }))
);
const PosterPreviewModal = lazy(() =>
  import('./components/customizer/PosterPreviewModal').then((m) => ({
    default: m.PosterPreviewModal,
  }))
);
const BlessingCardModal = lazy(() =>
  import('./components/hud/BlessingCardModal').then((m) => ({
    default: m.BlessingCardModal,
  }))
);
const PasscodePromptModal = lazy(() =>
  import('./components/hud/PasscodePromptModal').then((m) => ({
    default: m.PasscodePromptModal,
  }))
);

const GESTURE_LABEL: Record<GestureKind, string> = {
  idle: '等待手势（张手 / 捏合 / 比心）',
  open: '张手 · 星光绽放',
  pinch: '捏合 · 拉近照片',
  heart: '比心 · 流星雨彩蛋',
};

function detectInitialLiteMode(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.has('lite')) return params.get('lite') !== '0';
  if (params.has('hd')) return false;
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  return coarsePointer || window.innerWidth < 768;
}

function getInitialGiftConfig(initialLite: boolean): GiftConfig {
  if (typeof window === 'undefined') return readGiftConfigFromSearch('');
  const parsed = readGiftConfigFromSearch(window.location.search);
  const hasSharePayload = new URLSearchParams(window.location.search).has('s');
  // Apply mobile-friendly default particle density when no custom share URL overrides it
  if (initialLite && !hasSharePayload) {
    return {
      ...parsed,
      particleCount: 2800,
      boxCount: 90,
      bellCount: 100,
    };
  }
  return parsed;
}

export function App() {
  const [isLite, setIsLite] = useState<boolean>(() => detectInitialLiteMode());
  const [config, setConfig] = useState<GiftConfig>(() =>
    getInitialGiftConfig(detectInitialLiteMode())
  );
  const [mode, setMode] = useState<TreeDisplayMode>('tree');
  const [isPointerHolding, setIsPointerHolding] = useState(false);
  const [hasStartedAudio, setHasStartedAudio] = useState(false);
  const [isBlessingOpen, setIsBlessingOpen] = useState(false);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [isUiHidden, setIsUiHidden] = useState(false);
  const [shakePulse, setShakePulse] = useState(0);
  const [meteorBurstPulse, setMeteorBurstPulse] = useState(0);
  const [localPhotos, setLocalPhotos] = useState<LocalPhoto[]>([]);
  const [incomingBundleRef] = useState<EncryptedBundleRef | null>(() =>
    typeof window !== 'undefined'
      ? readBundleRefFromLocation(window.location.search, window.location.hash)
      : null
  );
  const [sharedPhotos, setSharedPhotos] = useState<LocalPhoto[] | null>(null);
  const [sharedPhotoStatus, setSharedPhotoStatus] = useState<
    'idle' | 'loading' | 'locked' | 'unlocked' | 'error'
  >(incomingBundleRef ? 'loading' : 'idle');
  const [sharedPhotoError, setSharedPhotoError] = useState<string | null>(null);
  const [isPasscodeModalOpen, setIsPasscodeModalOpen] = useState(false);
  const [isUnlockingSharedPhotos, setIsUnlockingSharedPhotos] = useState(false);
  const [activeBundleRef, setActiveBundleRef] = useState<EncryptedBundleRef | null>(null);
  const [isCreatingPhotoShare, setIsCreatingPhotoShare] = useState(false);
  const [photoShareError, setPhotoShareError] = useState<string | null>(null);
  const [selectedPhoto, setSelectedPhoto] = useState<LocalPhoto | null>(null);
  const [posterDataUrl, setPosterDataUrl] = useState<string | null>(null);
  const [isGeneratingPoster, setIsGeneratingPoster] = useState(false);
  const [audioStatus, setAudioStatus] = useState(() => audioEngine.getStatus());

  const captureSnapshotRef = useRef<(() => string | null) | null>(null);
  const prevGestureRef = useRef<GestureKind>('idle');
  const userPausedRef = useRef(false);
  const encryptedBufferRef = useRef<ArrayBuffer | null>(null);
  const sharedPhotosRef = useRef<LocalPhoto[] | null>(null);

  const theme = THEMES[config.theme];
  const displayPhotos = sharedPhotos ?? localPhotos;

  useEffect(() => {
    return audioEngine.subscribe(() => {
      setAudioStatus(audioEngine.getStatus());
    });
  }, []);

  // Stagger audio buffering & autoplay until after first 3D scene mount so initial paint is instant
  useEffect(() => {
    let active = true;
    const isMobileStart = detectInitialLiteMode();

    const startAudioOrWarmup = async () => {
      if (!active) return;
      await audioEngine.selectTrack(config.track);
      if (!active || userPausedRef.current) return;

      if (isMobileStart) {
        // On mobile cellular networks, warm up buffer silently without failing autoplay block
        audioEngine.warmUp();
        return;
      }

      const res = await audioEngine.play();
      if (active && res !== 'blocked') {
        setHasStartedAudio(true);
      }
    };

    const timer = window.setTimeout(() => {
      void startAudioOrWarmup();
    }, isMobileStart ? 850 : 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
    // Run once on initial load; subsequent track changes go through handleSelectTrack
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const replaceSharedPhotos = useCallback((next: LocalPhoto[] | null) => {
    const prev = sharedPhotosRef.current;
    if (prev) {
      for (const item of prev) URL.revokeObjectURL(item.url);
    }
    sharedPhotosRef.current = next;
    setSharedPhotos(next);
  }, []);

  const applyDecryptedBundle = useCallback(
    (items: Array<{ name: string; blob: Blob }>) => {
      const baseTs = Date.now();
      const photos: LocalPhoto[] = items.map((item, idx) => ({
        id: `shared-${baseTs}-${idx}`,
        name: item.name,
        createdAt: baseTs + idx,
        url: URL.createObjectURL(item.blob),
      }));
      replaceSharedPhotos(photos);
      setSharedPhotoStatus('unlocked');
      setSharedPhotoError(null);
      setIsPasscodeModalOpen(false);
    },
    [replaceSharedPhotos]
  );

  useEffect(() => {
    return () => {
      if (sharedPhotosRef.current) {
        for (const item of sharedPhotosRef.current) URL.revokeObjectURL(item.url);
        sharedPhotosRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!incomingBundleRef) return;
    let active = true;
    const loadShared = async () => {
      try {
        const buf = await fetchEncryptedBundle(getPhotoVaultBaseUrl(), incomingBundleRef.id);
        if (!active) return;
        encryptedBufferRef.current = buf;
        if (peekBundleNeedsPasscode(buf)) {
          setSharedPhotoStatus('locked');
          setIsPasscodeModalOpen(true);
          return;
        }
        const decrypted = await decryptPhotoBundle(buf, incomingBundleRef.key);
        if (!active) return;
        applyDecryptedBundle(decrypted);
      } catch (err) {
        if (!active) return;
        setSharedPhotoStatus('error');
        setSharedPhotoError(err instanceof Error ? err.message : '私密照片读取失败');
      }
    };
    void loadShared();
    return () => {
      active = false;
    };
  }, [incomingBundleRef, applyDecryptedBundle]);

  const handleSubmitPasscode = useCallback(
    async (passcode: string) => {
      const buf = encryptedBufferRef.current;
      if (!buf || !incomingBundleRef) return;
      setIsUnlockingSharedPhotos(true);
      setSharedPhotoError(null);
      try {
        const decrypted = await decryptPhotoBundle(buf, incomingBundleRef.key, passcode);
        applyDecryptedBundle(decrypted);
      } catch (err) {
        setSharedPhotoError(err instanceof Error ? err.message : '暗号验证失败');
      } finally {
        setIsUnlockingSharedPhotos(false);
      }
    },
    [incomingBundleRef, applyDecryptedBundle]
  );

  useEffect(() => {
    let active = true;
    void loadLocalPhotos().then((photos) => {
      if (active) setLocalPhotos(photos);
    });
    return () => {
      active = false;
    };
  }, []);

  const triggerSnowShake = useCallback(() => {
    setShakePulse((n) => n + 1);
    audioEngine.playBellShakeSfx();
  }, []);

  const { triggerShake, requestMotionPermission, handlePointerWhip } =
    useShakeDetector(triggerSnowShake);

  const { handState, videoRef, toggleEnabled: toggleHand } = useHandGesture();

  const handleStartMusic = useCallback(async () => {
    userPausedRef.current = false;
    setHasStartedAudio(true);
    await requestMotionPermission();
    await audioEngine.play();
  }, [requestMotionPermission]);

  const handleTriggerMeteorHeart = useCallback(() => {
    setMeteorBurstPulse((n) => n + 1);
    audioEngine.playHeartMagicSfx();
  }, []);

  // Play chime when user forms two-hand heart via webcam
  useEffect(() => {
    const prev = prevGestureRef.current;
    prevGestureRef.current = handState.gesture;
    if (handState.enabled && handState.gesture === 'heart' && prev !== 'heart') {
      audioEngine.playHeartMagicSfx();
    }
  }, [handState.enabled, handState.gesture]);

  const handleSelectTheme = useCallback((themeId: ThemeId) => {
    const defaults = getThemeDecorDefaults(themeId);
    setConfig((prev) => ({
      ...prev,
      theme: themeId,
      ...defaults,
    }));
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<GiftConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectTrack = useCallback((index: number) => {
    setConfig((prev) => ({ ...prev, track: index }));
    void audioEngine.selectTrack(index);
  }, []);

  const handleUploadAudio = useCallback((file: File) => {
    setHasStartedAudio(true);
    void audioEngine.loadCustomFile(file);
  }, []);

  const handleUploadPhotos = useCallback(
    async (files: FileList) => {
      const valid = Array.from(files).filter((f) => f.type.startsWith('image/'));
      const saved = await Promise.all(valid.map((file) => saveLocalPhoto(file)));
      replaceSharedPhotos(null);
      setActiveBundleRef(null);
      setPhotoShareError(null);
      setLocalPhotos((prev) => [...prev, ...saved]);
    },
    [replaceSharedPhotos]
  );

  const handleDeletePhoto = useCallback(
    async (id: string) => {
      await deleteLocalPhoto(id);
      replaceSharedPhotos(null);
      setActiveBundleRef(null);
      setPhotoShareError(null);
      setLocalPhotos((prev) => {
        const target = prev.find((p) => p.id === id);
        if (target) URL.revokeObjectURL(target.url);
        return prev.filter((p) => p.id !== id);
      });
    },
    [replaceSharedPhotos]
  );

  const handleCreateEncryptedPhotoShare = useCallback(
    async (passcode: string, ttlDays: 7 | 30): Promise<string | null> => {
      setIsCreatingPhotoShare(true);
      setPhotoShareError(null);
      try {
        const storedRows = await loadLocalPhotoBlobs();
        const activeIds = new Set(localPhotos.map((p) => p.id));
        const items = storedRows
          .filter((row) => activeIds.has(row.id))
          .map((row) => ({ blob: row.blob, name: row.name }));

        const bundle = await buildEncryptedPhotoBundleFromBlobs(items, passcode);
        const uploaded = await uploadEncryptedBundle(getPhotoVaultBaseUrl(), bundle.payload, ttlDays);
        const nextRef: EncryptedBundleRef = { id: uploaded.id, key: bundle.urlKey };
        setActiveBundleRef(nextRef);
        return buildShareUrl(config, window.location.href, nextRef);
      } catch (err) {
        setPhotoShareError(err instanceof Error ? err.message : '私密照片加密上传失败');
        return null;
      } finally {
        setIsCreatingPhotoShare(false);
      }
    },
    [config, localPhotos]
  );

  const handleGeneratePoster = useCallback(async () => {
    const snapshot = captureSnapshotRef.current?.();
    if (!snapshot) return;
    setIsGeneratingPoster(true);
    try {
      const { generateGiftPoster } = await import('./utils/posterGenerator');
      const bundleForPoster =
        activeBundleRef ?? (localPhotos.length === 0 ? incomingBundleRef : null);
      const shareUrl = buildShareUrl(config, window.location.href, bundleForPoster);
      const url = await generateGiftPoster({
        snapshotDataUrl: snapshot,
        config,
        theme,
        shareUrl,
      });
      setPosterDataUrl(url);
    } finally {
      setIsGeneratingPoster(false);
    }
  }, [activeBundleRef, config, incomingBundleRef, localPhotos.length, theme]);

  const registerCapture = useCallback((fn: (() => string | null) | null) => {
    captureSnapshotRef.current = fn;
  }, []);

  const getAudioMetrics = useCallback(() => audioEngine.getMetrics(), []);

  return (
    <main
      className="w-full h-screen relative overflow-hidden"
      style={{ backgroundColor: theme.bgColor, color: theme.textPrimary }}
      onPointerMove={(e) => handlePointerWhip(e.clientX)}
    >
      {/* Full-Screen 3D Luminous Particle Christmas Tree */}
      <div
        className="w-full h-full"
        onPointerDown={(e) => {
          if (e.button === 0 || e.pointerType !== 'mouse') {
            setIsPointerHolding(true);
            if (!hasStartedAudio && !userPausedRef.current) {
              void handleStartMusic();
            }
          }
        }}
        onPointerUp={() => setIsPointerHolding(false)}
        onPointerLeave={() => setIsPointerHolding(false)}
        onPointerCancel={() => setIsPointerHolding(false)}
      >
        <ChristmasTreeScene
          config={config}
          theme={theme}
          mode={mode}
          isPlaying={audioStatus.isPlaying}
          isBursting={isPointerHolding}
          isLite={isLite}
          shakePulse={shakePulse}
          meteorBurstPulse={meteorBurstPulse}
          handState={handState}
          localPhotos={displayPhotos}
          getAudioMetrics={getAudioMetrics}
          onRegisterCapture={registerCapture}
        />
      </div>

      {/* Top HUD */}
      <TopBar
        theme={theme}
        recipientName={config.to}
        mode={mode}
        isBursting={isPointerHolding}
        isPlaying={audioStatus.isPlaying}
        isMuted={audioStatus.muted}
        isUiHidden={isUiHidden}
        handState={handState}
        onToggleMode={() => setMode((m) => (m === 'tree' ? 'float' : 'tree'))}
        onOpenBlessing={() => {
          audioEngine.playUnboxSfx();
          setIsBlessingOpen(true);
        }}
        onTogglePlay={() => {
          setHasStartedAudio(true);
          void audioEngine.togglePlay().then((nowPlaying) => {
            userPausedRef.current = !nowPlaying;
          });
        }}
        onToggleMute={() => audioEngine.setMuted(!audioStatus.muted)}
        onToggleHand={toggleHand}
        onToggleHideUi={() => setIsUiHidden((v) => !v)}
      />

      {/* Optional Webcam Preview (only visible when user enables Hand Magic) */}
      {!isUiHidden && handState.enabled && (
        <div
          className="fixed left-4 bottom-24 z-20 glass-panel rounded-2xl p-2.5 w-44 flex flex-col gap-2"
          style={{ backgroundColor: theme.panelBg, borderColor: theme.borderSubtle }}
        >
          <div className="relative rounded-xl overflow-hidden bg-black/50 aspect-[4/3]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="w-full h-full object-cover -scale-x-100"
            />
            {handState.status === 'loading' && (
              <div className="absolute inset-0 flex items-center justify-center text-[11px] bg-black/60">
                手势引擎加载中…
              </div>
            )}
            {handState.status === 'error' && (
              <div className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] bg-black/75 text-rose-300">
                {handState.errorMessage || '摄像头不可用'}
              </div>
            )}
          </div>
          <div className="text-[11px] leading-tight text-center" style={{ color: theme.accentPrimary }}>
            {handState.status === 'ready'
              ? handState.isPresent
                ? GESTURE_LABEL[handState.gesture]
                : '请将手掌放入镜头内'
              : '手势控制待命中'}
          </div>
        </div>
      )}

      {/* Subtle hint line above bottom dock */}
      {!isUiHidden && !isCustomizerOpen && (
        <div className="fixed bottom-28 sm:bottom-[4.65rem] inset-x-0 z-10 flex flex-col items-center gap-1.5 pointer-events-none px-4">
          {sharedPhotoStatus === 'locked' && !isPasscodeModalOpen && (
            <button
              type="button"
              onClick={() => setIsPasscodeModalOpen(true)}
              className="pointer-events-auto text-xs font-medium px-3.5 py-1.5 rounded-full bg-black/65 backdrop-blur-md border flex items-center gap-1.5 cursor-pointer hover:bg-black/80"
              style={{ borderColor: theme.accentPrimary, color: theme.accentPrimary }}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>输入暗号解锁专属 3D 照片墙</span>
            </button>
          )}
          {sharedPhotoStatus === 'loading' && (
            <span
              className="text-[11px] px-3 py-1 rounded-full bg-black/60 border"
              style={{ color: theme.accentPrimary, borderColor: theme.borderSubtle }}
            >
              正在加载端到端加密照片…
            </span>
          )}
          {sharedPhotoStatus === 'error' && sharedPhotoError && !isPasscodeModalOpen && (
            <span
              role="status"
              className="text-[11px] px-3 py-1 rounded-full bg-black/65 border text-rose-300"
              style={{ borderColor: 'rgba(253,164,175,0.35)' }}
            >
              {sharedPhotoError}
            </span>
          )}
          <span
            className="text-[11px] tracking-wider text-center px-3 py-1 rounded-full bg-black/45 backdrop-blur-sm border"
            style={{ color: theme.textMuted, borderColor: 'rgba(255,255,255,0.08)' }}
          >
            拖动旋转 · 滚轮缩放 · 长按树体绽放 · 点击相框放大
          </span>
        </div>
      )}

      {/* Bottom Interactive Dock */}
      {!isUiHidden && (
        <nav
          aria-label="圣诞树互动工具栏"
          className="fixed bottom-4 inset-x-0 z-20 flex justify-center px-3 pointer-events-none"
        >
          <div
            className="pointer-events-auto glass-panel rounded-2xl sm:rounded-full p-1.5 flex items-center gap-1.5 sm:gap-2 flex-wrap justify-center shadow-2xl"
            style={{ backgroundColor: theme.panelBg, borderColor: theme.borderSubtle }}
          >
            {!hasStartedAudio && (
              <button
                type="button"
                onClick={handleStartMusic}
                className="px-3 py-2 rounded-xl sm:rounded-full text-xs font-medium flex items-center gap-1.5 cursor-pointer ring-1 animate-pulse hover:bg-white/10 transition-all"
                style={{
                  color: theme.accentPrimary,
                  borderColor: theme.accentPrimary,
                }}
              >
                <Music className="w-3.5 h-3.5" />
                <span>开启音乐</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setMode((m) => (m === 'tree' ? 'float' : 'tree'))}
              className="px-3 py-2 rounded-xl sm:rounded-full text-xs flex items-center gap-1.5 cursor-pointer hover:bg-white/10 transition-colors"
              style={{ color: theme.textPrimary }}
            >
              <Sparkles className="w-3.5 h-3.5" style={{ color: theme.accentPrimary }} />
              <span>{mode === 'tree' ? '星光漂浮' : '聚拢成树'}</span>
            </button>

            <button
              type="button"
              onClick={triggerShake}
              className="px-3 py-2 rounded-xl sm:rounded-full text-xs flex items-center gap-1.5 cursor-pointer hover:bg-white/10 transition-colors"
              style={{ color: theme.textPrimary }}
            >
              <Snowflake className="w-3.5 h-3.5" style={{ color: theme.iceAccent }} />
              <span>摇一摇飘雪</span>
            </button>

            <button
              type="button"
              onClick={handleTriggerMeteorHeart}
              className="px-3 py-2 rounded-xl sm:rounded-full text-xs flex items-center gap-1.5 cursor-pointer hover:bg-white/10 transition-colors"
              style={{ color: theme.textPrimary }}
            >
              <Heart className="w-3.5 h-3.5" style={{ color: theme.accentSecondary }} />
              <span>流星许愿</span>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.playUnboxSfx();
                setIsBlessingOpen(true);
              }}
              className="px-3 py-2 rounded-xl sm:rounded-full text-xs flex items-center gap-1.5 cursor-pointer hover:bg-white/10 transition-colors"
              style={{ color: theme.textPrimary }}
            >
              <Gift className="w-3.5 h-3.5" style={{ color: theme.accentSecondary }} />
              <span>祝福信</span>
            </button>

            <button
              type="button"
              onClick={() => setIsCustomizerOpen((v) => !v)}
              className="px-3.5 py-2 rounded-xl sm:rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
              style={{ backgroundColor: theme.accentPrimary, color: '#14111c' }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>圣诞布置与分享</span>
            </button>
          </div>
        </nav>
      )}

      {/* Lazy-loaded Customizer, Blessing Modal & Poster Modal */}
      <Suspense fallback={null}>
        {!isUiHidden && isCustomizerOpen && (
          <CustomizerDrawer
            isOpen
            config={config}
            theme={theme}
            mode={mode}
            isLite={isLite}
            localPhotos={localPhotos}
            activeBundleRef={activeBundleRef}
            isCreatingPhotoShare={isCreatingPhotoShare}
            photoShareError={photoShareError}
            audioStatus={audioStatus}
            isGeneratingPoster={isGeneratingPoster}
            onChangeMode={setMode}
            onToggleLite={setIsLite}
            onSelectTheme={handleSelectTheme}
            onUpdateConfig={handleUpdateConfig}
            onSelectTrack={handleSelectTrack}
            onUploadAudio={handleUploadAudio}
            onUploadPhotos={handleUploadPhotos}
            onDeletePhoto={handleDeletePhoto}
            onCreateEncryptedPhotoShare={handleCreateEncryptedPhotoShare}
            onGeneratePoster={handleGeneratePoster}
            onClose={() => setIsCustomizerOpen(false)}
          />
        )}

        {(isBlessingOpen || selectedPhoto !== null) && (
          <BlessingCardModal
            isOpen={isBlessingOpen}
            config={config}
            theme={theme}
            localPhotos={displayPhotos}
            selectedPhoto={selectedPhoto}
            onSelectPhoto={setSelectedPhoto}
            onClose={() => setIsBlessingOpen(false)}
          />
        )}

        {isPasscodeModalOpen && (
          <PasscodePromptModal
            isOpen={isPasscodeModalOpen}
            senderName={config.from}
            theme={theme}
            isUnlocking={isUnlockingSharedPhotos}
            errorMessage={sharedPhotoError}
            onSubmitPasscode={handleSubmitPasscode}
            onClose={() => setIsPasscodeModalOpen(false)}
          />
        )}

        {posterDataUrl && (
          <PosterPreviewModal
            posterDataUrl={posterDataUrl}
            theme={theme}
            onClose={() => setPosterDataUrl(null)}
          />
        )}
      </Suspense>
    </main>
  );
}

export default App;
