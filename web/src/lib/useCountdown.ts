import { useEffect, useRef, useState } from 'react';

export function useCountdown(limitSec: number | null | undefined, onTimeout: () => void) {
  const [remaining, setRemaining] = useState<number | null>(limitSec ? limitSec : null);
  const firedRef = useRef(false);
  const cbRef = useRef(onTimeout);
  cbRef.current = onTimeout;

  useEffect(() => {
    if (!limitSec) {
      setRemaining(null);
      return;
    }
    firedRef.current = false;
    setRemaining(limitSec);
    const start = Date.now();
    const interval = setInterval(() => {
      const elapsed = (Date.now() - start) / 1000;
      const rem = Math.max(0, limitSec - elapsed);
      setRemaining(rem);
      if (rem <= 0 && !firedRef.current) {
        firedRef.current = true;
        clearInterval(interval);
        try { cbRef.current(); } catch {}
      }
    }, 100);
    return () => clearInterval(interval);
  }, [limitSec]);

  return remaining;
}
