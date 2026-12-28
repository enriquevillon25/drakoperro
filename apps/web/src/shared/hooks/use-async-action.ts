import { useCallback, useEffect, useRef, useState } from 'react';

type Attempt<T> =
  | Readonly<{ status: 'completed'; value: T }>
  | Readonly<{ status: 'failed' }>
  | Readonly<{ status: 'discarded' }>;
/** Evita doble envío y descarta efectos de presentación tras abandonar una pantalla. */
export function useAsyncAction() {
  const [busy, setBusy] = useState(false);
  const active = useRef(false);
  const sequence = useRef(0);
  useEffect(
    () => () => {
      sequence.current += 1;
    },
    [],
  );
  const execute = useCallback(async <T>(run: () => Promise<T>): Promise<Attempt<T>> => {
    if (active.current) return { status: 'discarded' };
    active.current = true;
    const id = ++sequence.current;
    setBusy(true);
    try {
      const value = await run();
      return id === sequence.current ? { status: 'completed', value } : { status: 'discarded' };
    } catch {
      return { status: id === sequence.current ? 'failed' : 'discarded' };
    } finally {
      if (id === sequence.current) {
        active.current = false;
        setBusy(false);
      }
    }
  }, []);
  return { busy, execute };
}
