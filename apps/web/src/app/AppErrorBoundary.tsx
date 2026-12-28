import { Component } from 'react';
import type { ReactNode } from 'react';

export class AppErrorBoundary extends Component<
  Readonly<{ children: ReactNode }>,
  Readonly<{ failed: boolean }>
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (this.state.failed)
      return (
        <main className="center-state">
          <h1 tabIndex={-1}>No pudimos cargar esta pantalla</h1>
          <p>Inténtalo de nuevo para continuar.</p>
          <button
            type="button"
            className="button button-primary"
            onClick={() => window.location.reload()}
          >
            Recargar página
          </button>
        </main>
      );
    return this.props.children;
  }
}
