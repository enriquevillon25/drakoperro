import { createContext, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { DrakoProvider, naturalCare } from '@drako/ui';
import type { CSSProperties } from 'react';
import type { AuthFlow } from '../features/auth/model/auth-flow.js';
import type { WebServices } from './services.js';

const ServicesContext = createContext<WebServices | null>(null);
interface FlowContextValue {
  readonly flow: AuthFlow;
  readonly setFlow: (flow: AuthFlow) => void;
}
const FlowContext = createContext<FlowContextValue | null>(null);
const theme: CSSProperties & Record<`--${string}`, string> = {
  '--background': naturalCare.color.light.background,
  '--surface': naturalCare.color.light.surface,
  '--surface-alt': naturalCare.color.light.surfaceAlt,
  '--text': naturalCare.color.light.text,
  '--muted': naturalCare.color.light.textMuted,
  '--primary': naturalCare.color.light.primary,
  '--border': naturalCare.color.light.border,
  '--danger': naturalCare.color.light.danger,
  '--danger-soft': naturalCare.color.light.dangerSoft,
  '--mint': naturalCare.brand.mint,
};

export function AppProviders({
  services,
  children,
}: Readonly<{ services: WebServices; children: ReactNode }>) {
  const [flow, setFlow] = useState<AuthFlow>({ kind: 'none' });
  useEffect(() => {
    void services.session.restore();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void services.session.restore();
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('pageshow', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    const channel =
      typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('drako-session');
    if (channel)
      channel.onmessage = () => {
        void services.session.restore();
      };
    let previous = services.session.getSnapshot();
    const unsubscribe = services.session.subscribe(() => {
      const next = services.session.getSnapshot();
      const before = previous.status === 'authenticated' ? previous.session.sessionRef : null;
      const after = next.status === 'authenticated' ? next.session.sessionRef : null;
      previous = next;
      if (before !== after) {
        setFlow({ kind: 'none' });
        channel?.postMessage({ type: 'changed' });
      }
    });
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('pageshow', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      channel?.close();
      unsubscribe();
    };
  }, [services]);
  return (
    <DrakoProvider>
      <div className="web-app" style={theme}>
        <ServicesContext value={services}>
          <FlowContext value={{ flow, setFlow }}>{children}</FlowContext>
        </ServicesContext>
      </div>
    </DrakoProvider>
  );
}

export function useServices(): WebServices {
  const value = useContext(ServicesContext);
  if (!value) throw new Error('Falta el proveedor de servicios web.');
  return value;
}
export function useAuthFlow(): FlowContextValue {
  const value = useContext(FlowContext);
  if (!value) throw new Error('Falta el proveedor del flujo de acceso.');
  return value;
}
export function useSession() {
  const { session } = useServices();
  return { state: useSyncExternalStore(session.subscribe, session.getSnapshot), store: session };
}
