import type { CSSProperties, SVGProps } from 'react';

export type IconName =
  | 'play'
  | 'pause'
  | 'previous'
  | 'next'
  | 'settings'
  | 'display'
  | 'expand'
  | 'volume'
  | 'volumeMute'
  | 'minimize'
  | 'maximize'
  | 'restore'
  | 'close'
  | 'check'
  | 'chevronDown'
  | 'chevronRight'
  | 'arrowRight'
  | 'clock'
  | 'artwork'
  | 'lyrics'
  | 'cinematic'
  | 'ambient'
  | 'warning'
  | 'copy'
  | 'upload'
  | 'link'
  | 'refresh'
  | 'headphones'
  | 'shield'
  | 'info'
  | 'theme'
  | 'motion'
  | 'monitor'
  | 'trash'
  | 'spotify'
  | 'sparkle'
  | 'stop'
  | 'eye'
  | 'eyeOff'
  | 'lock'
  | 'unlock'
  | 'download';

type Props = SVGProps<SVGSVGElement> & {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  style?: CSSProperties;
};

export function Icon({ name, size = 18, strokeWidth = 1.6, style, ...rest }: Props) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
    style,
    ...rest
  };

  switch (name) {
    case 'play':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M8.2 4.9c0-.8.9-1.3 1.6-.9l9.1 6.1c.7.4.7 1.4 0 1.8l-9.1 6.1c-.7.4-1.6-.1-1.6-.9V4.9Z" />
        </svg>
      );
    case 'pause':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="6.4" y="4.5" width="3.7" height="15" rx="1.1" />
          <rect x="13.9" y="4.5" width="3.7" height="15" rx="1.1" />
        </svg>
      );
    case 'previous':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="5" y="5" width="2.2" height="14" rx="1" />
          <path d="M18.6 6.2c0-.8-.9-1.2-1.5-.8l-8 5.8c-.6.4-.6 1.3 0 1.7l8 5.8c.6.4 1.5 0 1.5-.8V6.2Z" />
        </svg>
      );
    case 'next':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="16.8" y="5" width="2.2" height="14" rx="1" />
          <path d="M5.4 6.2c0-.8.9-1.2 1.5-.8l8 5.8c.6.4.6 1.3 0 1.7l-8 5.8c-.6.4-1.5 0-1.5-.8V6.2Z" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
          <circle cx="15" cy="7" r="2" />
          <circle cx="9" cy="17" r="2" />
        </svg>
      );
    case 'display':
    case 'monitor':
      return (
        <svg {...common}>
          <rect x="2.8" y="4.2" width="18.4" height="12.2" rx="1.6" />
          <path d="M9 20.2h6M12 16.4v3.8" />
        </svg>
      );
    case 'expand':
      return (
        <svg {...common}>
          <path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5" />
        </svg>
      );
    case 'volume':
      return (
        <svg {...common}>
          <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4V9.5Z" />
          <path d="M15.4 9.4a3.6 3.6 0 0 1 0 5.2M18 7a7 7 0 0 1 0 10" />
        </svg>
      );
    case 'volumeMute':
      return (
        <svg {...common}>
          <path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4V9.5Z" />
          <path d="m16 9.5 5 5M21 9.5l-5 5" />
        </svg>
      );
    case 'minimize':
      return (
        <svg {...common}>
          <path d="M6 12h12" />
        </svg>
      );
    case 'maximize':
      return (
        <svg {...common}>
          <rect x="5.5" y="5.5" width="13" height="13" rx="1.2" />
        </svg>
      );
    case 'restore':
      return (
        <svg {...common}>
          <rect x="4.5" y="7.5" width="11" height="11" rx="1.2" />
          <path d="M8 7.5v-3h11.5V16h-3" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <path d="m6 6 12 12M18 6 6 18" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <path d="m5 12.5 4.3 4.3L19 7" />
        </svg>
      );
    case 'chevronDown':
      return (
        <svg {...common}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      );
    case 'chevronRight':
      return (
        <svg {...common}>
          <path d="m9 6 6 6-6 6" />
        </svg>
      );
    case 'arrowRight':
      return (
        <svg {...common}>
          <path d="M4 12h16M14 6l6 6-6 6" />
        </svg>
      );
    case 'clock':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7.5V12l3 2" />
        </svg>
      );
    case 'artwork':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="2" />
          <circle cx="9" cy="9" r="1.6" />
          <path d="m4.5 17 4.6-4.4 3.4 3.2 2.5-2.4 4.5 4.1" />
        </svg>
      );
    case 'lyrics':
      return (
        <svg {...common}>
          <path d="M4 6.5h10M4 11h16M4 15.5h12M4 20h7" />
        </svg>
      );
    case 'cinematic':
      return (
        <svg {...common}>
          <rect x="3" y="4.5" width="18" height="15" rx="1.6" />
          <path d="M8 4.5v15M16 4.5v15" opacity=".45" />
          <path d="m10.8 9 4 3-4 3V9Z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'ambient':
      return (
        <svg {...common}>
          <path d="M19.6 14.4A7.8 7.8 0 0 1 9.6 4.4a8 8 0 1 0 10 10Z" />
        </svg>
      );
    case 'warning':
      return (
        <svg {...common}>
          <path d="M12 4 21 20H3L12 4Z" />
          <path d="M12 9.5v4.6M12 17.3v.2" />
        </svg>
      );
    case 'copy':
      return (
        <svg {...common}>
          <rect x="8.5" y="8.5" width="11" height="11" rx="1.6" />
          <path d="M15.5 8.5v-3h-11v11h3" />
        </svg>
      );
    case 'upload':
      return (
        <svg {...common}>
          <path d="M12 16V4.5M7.5 9 12 4.5 16.5 9M4.5 15v4.5h15V15" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M12 4.5V16M7.5 11.5 12 16l4.5-4.5M4.5 19.5h15" />
        </svg>
      );
    case 'link':
      return (
        <svg {...common}>
          <path d="m10 14 4-4" />
          <path d="M7.5 16.5 6 18a3.5 3.5 0 0 1-5-5l3-3a3.5 3.5 0 0 1 5 0" transform="translate(1 -1)" />
          <path d="M16.5 7.5 18 6a3.5 3.5 0 0 1 5 5l-3 3a3.5 3.5 0 0 1-5 0" transform="translate(-1 1)" />
        </svg>
      );
    case 'refresh':
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 1 0-2.4 6.3" />
          <path d="M20 4.5V11h-6.5" />
        </svg>
      );
    case 'headphones':
      return (
        <svg {...common}>
          <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
          <path d="M4 14h2.5v6H5.5A1.5 1.5 0 0 1 4 18.5V14ZM20 14h-2.5v6h1a1.5 1.5 0 0 0 1.5-1.5V14Z" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3 20 6v6c0 4.5-3.2 7.6-8 9-4.8-1.4-8-4.5-8-9V6l8-3Z" />
          <path d="m8.8 12 2.2 2.2 4.2-4.4" />
        </svg>
      );
    case 'info':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.6" />
          <path d="M12 10.8v5.6M12 7.7v.2" />
        </svg>
      );
    case 'theme':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2.8v2M12 19.2v2M2.8 12h2M19.2 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M18.5 5.5l-1.4 1.4M6.9 17.1l-1.4 1.4" />
        </svg>
      );
    case 'motion':
      return (
        <svg {...common}>
          <path d="M3 8c3-3 5 3 8 0s5 3 8 0M3 13c3-3 5 3 8 0s5 3 8 0M3 18c3-3 5 3 8 0s5 3 8 0" />
        </svg>
      );
    case 'trash':
      return (
        <svg {...common}>
          <path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7" />
          <path d="M10 11v5M14 11v5" />
        </svg>
      );
    case 'spotify':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <path d="M12 2.2a9.8 9.8 0 1 0 0 19.6 9.8 9.8 0 0 0 0-19.6Zm4.5 14.1a.76.76 0 0 1-1 .26c-2.8-1.7-6.3-2.1-10.4-1.2a.76.76 0 1 1-.34-1.48c4.5-1 8.4-.55 11.5 1.35.36.22.47.68.24 1.04v.03Zm1.2-2.7a.94.94 0 0 1-1.3.31c-3.2-2-8.1-2.55-11.9-1.4a.94.94 0 1 1-.55-1.8c4.35-1.31 9.75-.68 13.45 1.6.44.27.58.86.3 1.29Zm.1-2.8c-3.85-2.28-10.2-2.5-13.9-1.37a1.13 1.13 0 0 1-.66-2.16c4.2-1.28 11.2-1.03 15.65 1.6a1.13 1.13 0 1 1-1.1 1.93Z" />
        </svg>
      );
    case 'sparkle':
      return (
        <svg {...common}>
          <path d="M12 3.5c.6 4.3 2.6 6.3 6.9 6.9-4.3.6-6.3 2.6-6.9 6.9-.6-4.3-2.6-6.3-6.9-6.9 4.3-.6 6.3-2.6 6.9-6.9Z" />
          <path d="M18.5 15.5c.3 2 1.2 2.9 3.2 3.2-2 .3-2.9 1.2-3.2 3.2-.3-2-1.2-2.9-3.2-3.2 2-.3 2.9-1.2 3.2-3.2Z" />
        </svg>
      );
    case 'stop':
      return (
        <svg {...common} fill="currentColor" stroke="none">
          <rect x="6.2" y="6.2" width="11.6" height="11.6" rx="1.6" />
        </svg>
      );
    case 'eye':
      return (
        <svg {...common}>
          <path d="M2.8 12s3.4-6 9.2-6 9.2 6 9.2 6-3.4 6-9.2 6-9.2-6-9.2-6Z" />
          <circle cx="12" cy="12" r="2.6" />
        </svg>
      );
    case 'eyeOff':
      return (
        <svg {...common}>
          <path d="M4 4l16 16M9.9 5.4A9.6 9.6 0 0 1 12 5.1c5.8 0 9.2 6.9 9.2 6.9a16 16 0 0 1-2.2 3M6.4 7.3A16.8 16.8 0 0 0 2.8 12s3.4 6.9 9.2 6.9c1.5 0 2.9-.35 4.1-.9" />
        </svg>
      );
    case 'lock':
      return (
        <svg {...common}>
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
        </svg>
      );
    case 'unlock':
      return (
        <svg {...common}>
          <rect x="5" y="10" width="14" height="10" rx="2" />
          <path d="M8 10V7.5a4 4 0 0 1 7.5-1.8" />
        </svg>
      );
    default:
      return null;
  }
}
