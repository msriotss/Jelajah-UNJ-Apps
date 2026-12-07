import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

export function KomaSanMailboxIcon({ size = 24, className = '', ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M5 10V8a7 7 0 0 1 14 0v2" />
      <rect x="4" y="10" width="16" height="10" rx="2.5" />
      <path d="M8.5 14h7" />
      <path d="M12 20v2" />
      <path d="M19 6h2v3h-2" />
    </svg>
  );
}

export function MasjidIcon({ size = 24, className = '', ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 3v2" />
      <path d="M7 11a5 5 0 0 1 10 0" />
      <path d="M4 11h16v10H4z" />
      <path d="M10 21v-4a2 2 0 0 1 4 0v4" />
      <path d="M20 7v4" />
      <path d="M19 7h2" />
    </svg>
  );
}

export function FlamePinIcon({ size = 24, className = '', ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" />
      <path d="M12 6.8c1.6 1.7 2.2 3.1 2.2 4.3a2.2 2.2 0 1 1-4.4 0c0-1.2.8-2.6 2.2-4.3Z" />
    </svg>
  );
}
