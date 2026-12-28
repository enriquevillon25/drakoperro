import { useId, useState } from 'react';
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react';
import { Icon } from './Icon.js';
import type { IconName } from './Icon.js';

export function Button({
  children,
  busy = false,
  variant = 'primary',
  className = '',
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> &
  Readonly<{ busy?: boolean; variant?: 'primary' | 'secondary' | 'text' }>) {
  return (
    <button
      {...props}
      disabled={disabled || busy}
      aria-busy={busy}
      className={`button button-${variant} ${className}`}
    >
      {busy && <Icon name="loader" className="spin" size={18} />}
      {children}
    </button>
  );
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> &
  Readonly<{ label: string; error?: string; hint?: string; icon?: IconName }>;
export function Field({
  label,
  error,
  hint,
  icon,
  id: givenId,
  className = '',
  ...props
}: FieldProps) {
  const generated = useId();
  const id = givenId ?? generated;
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}</label>
      <div className={`input-wrap ${icon ? 'has-icon' : ''}`}>
        {icon && <Icon name={icon} className="input-icon" size={20} />}
        <input
          {...props}
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={error || hint ? `${id}-hint` : undefined}
        />
      </div>
      {(error || hint) && (
        <p className={error ? 'field-error' : 'field-hint'} id={`${id}-hint`}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function PasswordField({
  label = 'Contraseña',
  hint,
  ...props
}: Omit<FieldProps, 'type' | 'label' | 'icon'> & Readonly<{ label?: string }>) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="input-wrap has-icon has-action">
        <Icon name="lock" className="input-icon" size={20} />
        <input
          {...props}
          id={id}
          type={visible ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          <Icon name="eye" size={20} />
        </button>
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
    </div>
  );
}

export function Notice({
  children,
  tone = 'error',
}: Readonly<{ children: ReactNode; tone?: 'error' | 'success' | 'info' }>) {
  return (
    <div className={`notice notice-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export function LoadingScreen({
  message = 'Preparando tu espacio…',
}: Readonly<{ message?: string }>) {
  return (
    <main className="center-state" role="status">
      <span className="state-symbol">
        <Icon name="loader" size={30} className="spin" />
      </span>
      <p>{message}</p>
    </main>
  );
}
