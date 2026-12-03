import { useCallback, useEffect, useRef } from 'react';

interface DeviceMotionEventWithPermission extends DeviceMotionEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export function useShakeDetector(onShake: () => void) {
  const onShakeRef = useRef(onShake);
  onShakeRef.current = onShake;

  const lastShakeAtRef = useRef(0);
  const prevAccRef = useRef<{ x: number; y: number; z: number } | null>(null);
  const pointerSampleRef = useRef<{ x: number; t: number; dir: number; flips: number }>({
    x: 0,
    t: 0,
    dir: 0,
    flips: 0,
  });

  const triggerShake = useCallback(() => {
    const now = performance.now();
    if (now - lastShakeAtRef.current < 700) return;
    lastShakeAtRef.current = now;
    onShakeRef.current();
  }, []);

  const requestMotionPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('DeviceMotionEvent' in window)) return;
    const ctor = window.DeviceMotionEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof ctor?.requestPermission === 'function') {
      try {
        await ctor.requestPermission();
      } catch {
        // User denied or browser blocked motion prompt; fallback button still works
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleMotion = (event: DeviceMotionEventWithPermission) => {
      const acc = event.acceleration ?? event.accelerationIncludingGravity;
      if (!acc) return;

      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;

      if (!event.acceleration) {
        // Compute delta against previous gravity-included reading
        const prev = prevAccRef.current;
        prevAccRef.current = { x, y, z };
        if (!prev) return;
        const deltaMag = Math.hypot(x - prev.x, y - prev.y, z - prev.z);
        if (deltaMag > 16) {
          triggerShake();
        }
      } else {
        const mag = Math.hypot(x, y, z);
        if (mag > 14) {
          triggerShake();
        }
      }
    };

    window.addEventListener('devicemotion', handleMotion, { passive: true });
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
    };
  }, [triggerShake]);

  // Desktop subtle pointer whip detector (rapid back-and-forth cursor shake)
  const handlePointerWhip = useCallback(
    (clientX: number) => {
      const now = performance.now();
      const sample = pointerSampleRef.current;
      const dt = now - sample.t;

      if (dt > 260) {
        pointerSampleRef.current = { x: clientX, t: now, dir: 0, flips: 0 };
        return;
      }
      if (dt < 16) return;

      const dx = clientX - sample.x;
      const speed = Math.abs(dx) / (dt / 1000);
      const nextDir = dx > 12 ? 1 : dx < -12 ? -1 : 0;

      if (speed > 2100 && nextDir !== 0) {
        const flips = sample.dir !== 0 && nextDir !== sample.dir ? sample.flips + 1 : sample.flips;
        pointerSampleRef.current = { x: clientX, t: now, dir: nextDir, flips };
        if (flips >= 2) {
          pointerSampleRef.current = { x: clientX, t: now, dir: 0, flips: 0 };
          triggerShake();
        }
      } else {
        pointerSampleRef.current.x = clientX;
        pointerSampleRef.current.t = now;
      }
    },
    [triggerShake]
  );

  return {
    triggerShake,
    requestMotionPermission,
    handlePointerWhip,
  };
}
