import type { CSSProperties } from 'react';

export type IconName =
  | 'back'
  | 'mail'
  | 'lock'
  | 'eye'
  | 'check'
  | 'dog'
  | 'plus'
  | 'arrow'
  | 'logout'
  | 'loader'
  | 'shield';
/** Trazos Lucide del kit local de Drako. Licencia ISC: assets/icons/LICENSE.txt de la fuente r2. */
const paths: Record<IconName, readonly string[]> = {
  back: ['m15 18-6-6 6-6'],
  mail: [
    'm22 7-8.991 5.727a1.94 1.94 0 0 1-2.018 0L2 7',
    'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z',
  ],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4', 'M12 15v2'],
  eye: [
    'M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0',
    'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  ],
  check: ['m5 12 4 4L19 6'],
  dog: [
    'M10 5.172C10 3 8.5 2 7 2H3v6c0 1.5 1.5 3 3 3',
    'M14 5.172C14 3 15.5 2 17 2h4v6c0 1.5-1.5 3-3 3',
    'M6 8c0-2 2-3 6-3s6 1 6 3v8c0 4-3 6-6 6s-6-2-6-6Z',
    'M9 13h.01',
    'M15 13h.01',
    'M10 17h4l-2 2Z',
  ],
  plus: ['M12 5v14', 'M5 12h14'],
  arrow: ['M5 12h14', 'm12 5 7 7-7 7'],
  logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'm16 17 5-5-5-5', 'M21 12H9'],
  loader: ['M12 2a10 10 0 1 0 10 10'],
  shield: ['M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11', 'm9 12 2 2 4-4'],
};
export function Icon({
  name,
  size = 22,
  className,
  style,
}: Readonly<{ name: IconName; size?: number; className?: string; style?: CSSProperties }>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      style={style}
    >
      {paths[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
