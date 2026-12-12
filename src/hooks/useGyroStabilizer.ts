import { useCallback, useEffect, useRef, useState } from 'react';

interface GyroOffset {
  x: number; // normalized -1 to +1 of stabilization margin
  y: number; // normalized -1 to +1 of stabilization margin
}

interface DeviceMotionEventWithPermission {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

/**
 * Real-time mobile Electronic Image Stabilization (EIS) using the phone's IMU gyroscope.
 * Cancels high-frequency hand tremors within an 8% overscan margin while allowing smooth intentional pans.
 */
export function useGyroStabilizer(enabled: boolean, isFrontCamera: boolean) {
  const offsetRef = useRef<GyroOffset>({ x: 0, y: 0 });
  const smoothedRef = useRef<GyroOffset>({ x: 0, y: 0 });
  const lastEventTimeRef = useRef<number>(0);
  const [gyroActive, setGyroActive] = useState(false);

  const requestGyroPermission = useCallback(async () => {
    if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') return;
    const dme = DeviceMotionEvent as unknown as DeviceMotionEventWithPermission;
    if (typeof dme.requestPermission === 'function') {
      try {
        const res = await dme.requestPermission();
        if (res === 'granted') {
          setGyroActive(true);
        }
      } catch {
        // Permission dismissed or unavailable
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      offsetRef.current = { x: 0, y: 0 };
      smoothedRef.current = { x: 0, y: 0 };
      setGyroActive(false);
      return;
    }

    if (typeof window === 'undefined' || typeof DeviceMotionEvent === 'undefined') {
      return;
    }

    const handleMotion = (event: DeviceMotionEvent) => {
      const rate = event.rotationRate;
      if (!rate) return;

      const alpha = rate.alpha ?? 0; // pitch / vertical shake (deg/s)
      const beta = rate.beta ?? 0; // yaw / horizontal shake (deg/s)
      const gamma = rate.gamma ?? 0;

      if (alpha === 0 && beta === 0 && gamma === 0) return;

      setGyroActive(true);

      const now = performance.now();
      const dt = lastEventTimeRef.current
        ? Math.min(0.05, Math.max(0.004, (now - lastEventTimeRef.current) / 1000))
        : 0.016;
      lastEventTimeRef.current = now;

      // Determine portrait vs landscape phone orientation
      const isLandscape = window.innerWidth > window.innerHeight;
      const yawRate = isLandscape ? alpha : beta;
      const pitchRate = isLandscape ? beta : alpha;

      // Convert angular velocity (deg/s) into counter-shift normalized offset
      const sensitivity = 0.14;
      const mirrorSign = isFrontCamera ? -1 : 1;

      const nextX = offsetRef.current.x * 0.88 - yawRate * dt * sensitivity * mirrorSign;
      const nextY = offsetRef.current.y * 0.88 + pitchRate * dt * sensitivity;

      // Soft-clamp smoothly inside [-1, +1] overscan margin using tanh
      offsetRef.current = {
        x: Math.tanh(nextX),
        y: Math.tanh(nextY),
      };
    };

    window.addEventListener('devicemotion', handleMotion, { passive: true });
    return () => {
      window.removeEventListener('devicemotion', handleMotion);
      offsetRef.current = { x: 0, y: 0 };
      smoothedRef.current = { x: 0, y: 0 };
    };
  }, [enabled, isFrontCamera]);

  // Returns low-pass damped offset each render frame for silky zero-jitter framing
  const sampleOffset = useCallback((): GyroOffset => {
    if (!enabled) return { x: 0, y: 0 };
    const target = offsetRef.current;
    const prev = smoothedRef.current;
    // Gentle spring centering even between sensor ticks
    offsetRef.current = {
      x: target.x * 0.94,
      y: target.y * 0.94,
    };
    const next = {
      x: prev.x + (target.x - prev.x) * 0.35,
      y: prev.y + (target.y - prev.y) * 0.35,
    };
    smoothedRef.current = next;
    return next;
  }, [enabled]);

  return {
    gyroActive,
    requestGyroPermission,
    sampleOffset,
  };
}
