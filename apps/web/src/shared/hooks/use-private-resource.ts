import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '../api/http-client.js';
import { useSession } from '../../app/providers.js';

type Resource<T> =
  Readonly<{ status: 'loading' | 'error' }> | Readonly<{ status: 'ready'; value: T }>;
export function usePrivateResource<T>(load: (signal: AbortSignal) => Promise<T>) {
  const { store } = useSession();
  const [state, setState] = useState<Resource<T>>({ status: 'loading' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) setState({ status: 'ready', value });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) store.expire();
        else setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [load, revision, store]);
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setRevision((value) => value + 1);
  }, []);
  return { state, retry };
}
