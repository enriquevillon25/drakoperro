import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { View } from '@drako/ui';
import westie from '../../../assets/westie-welcome.jpg';
import { Icon } from '../../../shared/ui/Icon.js';

export function AuthLayout({
  title,
  description,
  children,
  back = '/iniciar-sesion',
  footer,
  className = '',
}: Readonly<{
  title: string;
  description?: ReactNode;
  children: ReactNode;
  back?: string;
  footer?: ReactNode;
  className?: string;
}>) {
  return (
    <main className={`auth-layout ${className}`}>
      <aside className="auth-aside" aria-label="Toda una vida juntos">
        <img src={westie} alt="" />
        <div className="aside-copy">
          <span className="eyebrow">A su lado, cada día</span>
          <p>
            Toda una vida
            <br />
            juntos.
          </p>
          <span>Su historia, sus cuidados y todos esos pequeños momentos que los unen.</span>
        </div>
        <a
          className="aside-credit"
          href="https://commons.wikimedia.org/wiki/File:West_Highland_White_Terrier.jpg"
          target="_blank"
          rel="noreferrer"
        >
          Fotografía: dtydontstop · CC BY 2.0
        </a>
      </aside>
      <View className="auth-panel">
        <header className="auth-header">
          <Link to={back} className="icon-link" aria-label="Volver">
            <Icon name="back" />
          </Link>
          <span>Tu cuenta</span>
          <span className="header-spacer" />
        </header>
        <div className="auth-body">
          <h1 tabIndex={-1}>{title}</h1>
          {description && <div className="auth-description">{description}</div>}
          {children}
        </div>
        {footer && <footer className="auth-footer">{footer}</footer>}
      </View>
    </main>
  );
}

export function SocialAccess() {
  return (
    <div className="social-access">
      <div className="divider">
        <span>O continúa con</span>
      </div>
      <div className="social-buttons">
        <button type="button" disabled>
          Google
        </button>
        <button type="button" disabled>
          Apple
        </button>
      </div>
      <p>Estos métodos aún no están disponibles.</p>
    </div>
  );
}
