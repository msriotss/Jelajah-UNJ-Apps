import { useCallback, useEffect, useRef, useState } from 'react';
import { UNJ_CAMPUS_A_CENTER } from '../../lib/geo';
import { haversineDistanceMeters, MAX_CAMPUS_RADIUS_METERS } from '../../lib/routing';

export type GpsStatus =
  | 'idle'
  | 'prompting'
  | 'requesting'
  | 'active'
  | 'out-of-campus'
  | 'denied'
  | 'unavailable'
  | 'timeout';

export interface GpsPosition {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp: number;
}

export interface UseCampusGpsResult {
  status: GpsStatus;
  position: GpsPosition | null;
  distanceFromCampusMeters: number | null;
  isWeakSignal: boolean;
  isMoving: boolean;
  facing: 'left' | 'right';
  errorMessage: string | null;
  requestStartGps: () => void;
  confirmPermission: () => void;
  declinePermission: () => void;
  stopGps: () => void;
}

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

export function useCampusGps(): UseCampusGpsResult {
  const [status, setStatus] = useState<GpsStatus>('idle');
  const [position, setPosition] = useState<GpsPosition | null>(null);
  const [distanceFromCampusMeters, setDistanceFromCampusMeters] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);
  const [facing, setFacing] = useState<'left' | 'right'>('right');

  const watchIdRef = useRef<number | null>(null);
  const prevStepPosRef = useRef<GpsPosition | null>(null);
  const movingTimerRef = useRef<number | null>(null);

  const clearWatchInternal = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (movingTimerRef.current !== null) {
      window.clearTimeout(movingTimerRef.current);
      movingTimerRef.current = null;
    }
    setIsMoving(false);
  }, []);

  const stopGps = useCallback(() => {
    clearWatchInternal();
    setStatus('idle');
    setPosition(null);
    setDistanceFromCampusMeters(null);
    setErrorMessage(null);
    prevStepPosRef.current = null;
  }, [clearWatchInternal]);

  const startWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage(
        'Perangkat atau peramban ini tidak mendukung GPS. Pilih titik awal manual di bawah.',
      );
      return;
    }

    clearWatchInternal();
    setStatus('requesting');
    setErrorMessage(null);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (geo) => {
        const nextPos: GpsPosition = {
          lat: geo.coords.latitude,
          lng: geo.coords.longitude,
          accuracy: geo.coords.accuracy ?? 999,
          timestamp: geo.timestamp || Date.now(),
        };

        const distFromCampus = Math.round(
          haversineDistanceMeters(
            nextPos.lat,
            nextPos.lng,
            UNJ_CAMPUS_A_CENTER[0],
            UNJ_CAMPUS_A_CENTER[1],
          ),
        );

        setPosition(nextPos);
        setDistanceFromCampusMeters(distFromCampus);

        if (distFromCampus > MAX_CAMPUS_RADIUS_METERS) {
          setStatus('out-of-campus');
          setErrorMessage('Kamu belum di area kampus');
          setIsMoving(false);
          return;
        }

        setStatus('active');
        setErrorMessage(null);

        // Karakter hanya berjalan saat perubahan posisi GPS > 2 meter dan sinyal akurat
        const prev = prevStepPosRef.current;
        if (nextPos.accuracy > 50) {
          setIsMoving(false);
        } else if (prev) {
          const movedMeters = haversineDistanceMeters(prev.lat, prev.lng, nextPos.lat, nextPos.lng);
          if (movedMeters > 2) {
            if (Math.abs(nextPos.lng - prev.lng) > 1e-7) {
              setFacing(nextPos.lng < prev.lng ? 'left' : 'right');
            }
            prevStepPosRef.current = nextPos;
            setIsMoving(true);
            if (movingTimerRef.current !== null) {
              window.clearTimeout(movingTimerRef.current);
            }
            movingTimerRef.current = window.setTimeout(() => {
              setIsMoving(false);
            }, 1400);
          }
        } else {
          prevStepPosRef.current = nextPos;
        }
      },
      (err) => {
        clearWatchInternal();
        if (err.code === err.PERMISSION_DENIED) {
          setStatus('denied');
          setErrorMessage(
            'Izin lokasi ditolak. Kamu tetap bisa memilih titik awal secara manual dari gedung terdekat atau ketuk di peta.',
          );
        } else if (err.code === err.TIMEOUT) {
          setStatus('timeout');
          setErrorMessage(
            'Waktu pencarian sinyal GPS habis. Coba lagi atau pilih titik awal manual.',
          );
        } else {
          setStatus('unavailable');
          setErrorMessage(
            'Sinyal GPS tidak tersedia saat ini. Kamu bisa memilih titik awal manual.',
          );
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 15000,
      },
    );
  }, [clearWatchInternal]);

  const requestStartGps = useCallback(() => {
    if (status === 'active' || status === 'requesting' || status === 'out-of-campus') {
      return;
    }
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setStatus('unavailable');
      setErrorMessage(
        'Perangkat atau peramban ini tidak mendukung GPS. Pilih titik awal manual di bawah.',
      );
      return;
    }
    setStatus('prompting');
  }, [status]);

  const confirmPermission = useCallback(() => {
    startWatch();
  }, [startWatch]);

  const declinePermission = useCallback(() => {
    clearWatchInternal();
    setStatus('idle');
  }, [clearWatchInternal]);

  useEffect(() => {
    return () => {
      clearWatchInternal();
    };
  }, [clearWatchInternal]);

  const isWeakSignal = position !== null && position.accuracy > 50;

  return {
    status,
    position,
    distanceFromCampusMeters,
    isWeakSignal,
    isMoving: isMoving && !isWeakSignal && status === 'active',
    facing,
    errorMessage,
    requestStartGps,
    confirmPermission,
    declinePermission,
    stopGps,
  };
}
