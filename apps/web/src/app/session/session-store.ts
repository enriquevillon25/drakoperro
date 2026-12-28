import type {
  PasswordSignInRequestV1,
  SessionViewV1,
  SignInResultV1,
} from '@drako/identity-access/contracts';
import type { AuthApi } from '../../features/auth/api/auth-api.js';

export type SessionState =
  | Readonly<{ status: 'checking' | 'anonymous' | 'unavailable' }>
  | Readonly<{ status: 'authenticated'; session: SessionViewV1 }>;

/** Estado de presentación; nunca sustituye la autoridad de Nest y PostgreSQL. */
export class SessionStore {
  private state: SessionState = { status: 'checking' };
  private readonly listeners = new Set<() => void>();
  private sequence = 0;
  private mutating = false;
  private refresh: Promise<void> | undefined;
  private controller: AbortController | undefined;

  constructor(private readonly api: AuthApi) {}
  getSnapshot = (): SessionState => this.state;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  restore = (): Promise<void> => {
    if (this.mutating) return Promise.resolve();
    if (this.refresh) return this.refresh;
    const sequence = this.sequence;
    const controller = new AbortController();
    this.controller = controller;
    const task = this.api
      .restore(controller.signal)
      .then((result) => {
        if (sequence !== this.sequence || controller.signal.aborted) return;
        if (result.status === 'authenticated')
          this.publish({ status: 'authenticated', session: result.session });
        else this.publish({ status: result.status });
      })
      .catch(() => {
        if (sequence === this.sequence && !controller.signal.aborted)
          this.publish({ status: 'unavailable' });
      })
      .finally(() => {
        if (this.refresh === task) this.refresh = undefined;
      });
    this.refresh = task;
    return task;
  };

  async signIn(input: PasswordSignInRequestV1): Promise<SignInResultV1> {
    const sequence = this.beginMutation();
    try {
      const result = await this.api.signIn(input);
      if (sequence !== this.sequence) return { status: 'unavailable' };
      if (result.status === 'authenticated') {
        // Confirma que el navegador conservó la cookie HttpOnly antes de abrir rutas privadas.
        const restored = await this.api.restore();
        if (sequence !== this.sequence) return { status: 'unavailable' };
        if (
          restored.status !== 'authenticated' ||
          restored.session.sessionRef !== result.session.sessionRef ||
          restored.session.accountId !== result.session.accountId
        ) {
          this.publish({ status: restored.status === 'unavailable' ? 'unavailable' : 'anonymous' });
          return { status: 'unavailable' };
        }
        this.publish({ status: 'authenticated', session: restored.session });
      }
      return result;
    } catch {
      return { status: 'unavailable' };
    } finally {
      if (sequence === this.sequence) this.mutating = false;
    }
  }

  async signOut(): Promise<boolean> {
    const sequence = this.beginMutation();
    try {
      const result = await this.api.signOut();
      if (sequence !== this.sequence || result.status !== 'signed-out') return false;
      this.publish({ status: 'anonymous' });
      return true;
    } catch {
      return false;
    } finally {
      if (sequence === this.sequence) this.mutating = false;
    }
  }

  expire = (): void => {
    this.sequence += 1;
    this.mutating = false;
    this.controller?.abort();
    this.refresh = undefined;
    this.publish({ status: 'anonymous' });
  };
  private beginMutation(): number {
    this.sequence += 1;
    this.controller?.abort();
    this.refresh = undefined;
    this.mutating = true;
    return this.sequence;
  }
  private publish(state: SessionState): void {
    this.state = Object.freeze(state);
    for (const listener of this.listeners) listener();
  }
}
