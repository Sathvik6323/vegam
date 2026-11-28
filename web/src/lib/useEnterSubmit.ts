import { useEffect, useRef } from 'react';

export function useEnterSubmit(submit: () => void, disabled: boolean) {
  const submitRef = useRef(submit);
  submitRef.current = submit;
  const disabledRef = useRef(disabled);
  disabledRef.current = disabled;
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (disabledRef.current) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        submitRef.current();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
}
