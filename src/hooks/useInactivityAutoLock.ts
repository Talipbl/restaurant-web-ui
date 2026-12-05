import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { branchSecuritySettingsService, sessionLockService } from '../api/services';
import { useRestaurant } from '../context/RestaurantContext';
import { setSessionLocked, useIsSessionLocked } from '../state/sessionLockStore';

/**
 * Hareketsizlik durumunda kullanıcı oturumunu otomatik kilitleyen hook.
 * Kullanıcı etkileşimlerini (mouse, klavye, dokunma) dinleyerek sayacı yönetir.
 */
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel', 'scroll'] as const;
const ACTIVITY_THROTTLE_MS = 1000;
const WARNING_SECONDS_BEFORE_LOCK = 30;

export function useInactivityAutoLock() {
  const { currentOuId } = useRestaurant();
  const isLocked = useIsSessionLocked();
  const [warningSecondsLeft, setWarningSecondsLeft] = useState<number | null>(null);

  const { data: settings } = useQuery({
    queryKey: ['branch-security-settings', currentOuId],
    queryFn: () => branchSecuritySettingsService.getSettings(),
    enabled: !!currentOuId,
    staleTime: 5 * 60 * 1000,
  });

  const timeoutMinutes = settings?.inactivityLockTimeoutMinutes;

  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lockTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastResetAtRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    if (lockTimerRef.current) clearTimeout(lockTimerRef.current);
    if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
    warningTimerRef.current = null;
    lockTimerRef.current = null;
    countdownIntervalRef.current = null;
  }, []);

  const triggerLock = useCallback(async () => {
    clearTimers();
    setWarningSecondsLeft(null);
    try {
      await sessionLockService.lock();
    } finally {
      setSessionLocked(true);
    }
  }, [clearTimers]);

  const resetTimer = useCallback(() => {
    clearTimers();
    setWarningSecondsLeft(null);

    if (!timeoutMinutes || timeoutMinutes <= 0) {
      return;
    }

    const timeoutMs = timeoutMinutes * 60 * 1000;
    const warningDelayMs = Math.max(timeoutMs - WARNING_SECONDS_BEFORE_LOCK * 1000, 0);

    warningTimerRef.current = setTimeout(() => {
      let secondsLeft = WARNING_SECONDS_BEFORE_LOCK;
      setWarningSecondsLeft(secondsLeft);

      countdownIntervalRef.current = setInterval(() => {
        secondsLeft -= 1;
        setWarningSecondsLeft(Math.max(secondsLeft, 0));
      }, 1000);
    }, warningDelayMs);

    lockTimerRef.current = setTimeout(() => {
      void triggerLock();
    }, timeoutMs);
  }, [timeoutMinutes, clearTimers, triggerLock]);

  // Oturum kilitliyken zamanlayıcı durdurulur; kilit açıldığında yeni sayaç başlar.
  useEffect(() => {
    if (isLocked) {
      clearTimers();
      setWarningSecondsLeft(null);
      return;
    }

    if (!timeoutMinutes) {
      return;
    }

    resetTimer();

    const handleActivity = () => {
      const now = Date.now();
      if (now - lastResetAtRef.current < ACTIVITY_THROTTLE_MS) {
        return;
      }
      lastResetAtRef.current = now;
      resetTimer();
    };

    ACTIVITY_EVENTS.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));

    return () => {
      ACTIVITY_EVENTS.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
      clearTimers();
    };
  }, [isLocked, timeoutMinutes, resetTimer, clearTimers]);

  return {
    warningSecondsLeft,
    extendSession: resetTimer,
  };
}
