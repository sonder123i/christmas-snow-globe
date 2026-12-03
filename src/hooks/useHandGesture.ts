import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandTrackerState } from '../types/gift';
import { classifyHandLandmarks, type HandLandmark } from '../utils/gestureClassifier';

interface MediaPipeHandsInstance {
  setOptions: (options: Record<string, unknown>) => void;
  onResults: (cb: (results: { multiHandLandmarks?: HandLandmark[][] }) => void) => void;
  send: (input: { image: HTMLVideoElement }) => Promise<void>;
  close: () => Promise<void>;
}

declare global {
  interface Window {
    Hands?: new (config: { locateFile: (file: string) => string }) => MediaPipeHandsInstance;
  }
}

let scriptPromise: Promise<void> | null = null;

function loadHandsScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if (window.Hands) return Promise.resolve();
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './mediapipe/hands/hands.js';
    script.async = true;
    script.onload = () => {
      if (window.Hands) resolve();
      else reject(new Error('MediaPipe Hands failed to register global'));
    };
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('无法加载手势识别模型脚本'));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export function useHandGesture() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [state, setState] = useState<HandTrackerState>({
    enabled: false,
    status: 'off',
    errorMessage: null,
    gesture: 'idle',
    pointerX: 0.5,
    pointerY: 0.5,
    isPresent: false,
  });

  const toggleEnabled = useCallback(() => {
    setState((prev) => ({
      ...prev,
      enabled: !prev.enabled,
      status: !prev.enabled ? 'loading' : 'off',
      errorMessage: null,
      gesture: 'idle',
      isPresent: false,
    }));
  }, []);

  const disable = useCallback(() => {
    setState({
      enabled: false,
      status: 'off',
      errorMessage: null,
      gesture: 'idle',
      pointerX: 0.5,
      pointerY: 0.5,
      isPresent: false,
    });
  }, []);

  useEffect(() => {
    if (!state.enabled) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let hands: MediaPipeHandsInstance | null = null;
    let rafId: number | null = null;
    let inFlight = false;

    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('当前浏览器不支持摄像头访问');
        }

        await loadHandsScript();
        if (cancelled) return;

        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const videoEl = videoRef.current ?? document.createElement('video');
        videoRef.current = videoEl;
        videoEl.srcObject = stream;
        videoEl.playsInline = true;
        videoEl.muted = true;
        await videoEl.play();

        if (!window.Hands) {
          throw new Error('MediaPipe Hands 初始化失败');
        }

        hands = new window.Hands({
          locateFile: (file: string) => `./mediapipe/hands/${file}`,
        });
        hands.setOptions({
          maxNumHands: 2,
          modelComplexity: 1,
          minDetectionConfidence: 0.55,
          minTrackingConfidence: 0.5,
        });

        hands.onResults((results) => {
          if (cancelled) return;
          const landmarks = results.multiHandLandmarks ?? [];
          if (landmarks.length === 0) {
            setState((prev) => ({
              ...prev,
              status: 'ready',
              isPresent: false,
              gesture: 'idle',
            }));
            return;
          }
          const classified = classifyHandLandmarks(landmarks);
          setState((prev) => ({
            ...prev,
            status: 'ready',
            isPresent: true,
            gesture: classified.gesture,
            pointerX: classified.pointerX,
            pointerY: classified.pointerY,
          }));
        });

        if (cancelled) return;
        setState((prev) => ({ ...prev, status: 'ready', errorMessage: null }));

        const pumpFrame = async () => {
          if (cancelled) return;
          if (!inFlight && videoEl.readyState >= 2 && hands) {
            inFlight = true;
            try {
              await hands.send({ image: videoEl });
            } catch {
              // Ignore transient single-frame errors
            } finally {
              inFlight = false;
            }
          }
          rafId = window.requestAnimationFrame(pumpFrame);
        };

        rafId = window.requestAnimationFrame(pumpFrame);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '摄像头不可用或权限被拒绝';
        setState((prev) => ({
          ...prev,
          status: 'error',
          errorMessage: msg,
          isPresent: false,
          gesture: 'idle',
        }));
      }
    };

    void start();

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
      if (hands) {
        void hands.close();
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
    };
  }, [state.enabled]);

  return {
    handState: state,
    videoRef,
    toggleEnabled,
    disable,
  };
}
