/** Toolbar icons: 24px line drawings that use the current text color. */
import type { ReactNode } from 'react';
import type { Align } from '../model/transform';

// --- icons (24px, stroke = currentColor) --------------------------------------
export const I = ({ children }: { children: ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
export const IconSelect = () => (
  <I>
    <path d="M5 3l13 7.5-5.5 1.5L10 18z" />
  </I>
);
export const IconHand = () => (
  <I>
    <path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3" />
  </I>
);
export const IconRow = () => (
  <I>
    <circle cx="5" cy="12" r="2.2" />
    <circle cx="12" cy="12" r="2.2" />
    <circle cx="19" cy="12" r="2.2" />
  </I>
);
export const IconSection = () => (
  <I>
    {[5, 12, 19].flatMap((y) => [5, 12, 19].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.9" />))}
  </I>
);
export const IconTable = () => (
  <I>
    <circle cx="12" cy="12" r="4.5" />
    <circle cx="12" cy="3.5" r="1.6" />
    <circle cx="12" cy="20.5" r="1.6" />
    <circle cx="3.5" cy="12" r="1.6" />
    <circle cx="20.5" cy="12" r="1.6" />
  </I>
);
export const IconPolygon = () => (
  <I>
    <path d="M4 8l7-4.5 9 4-2 11H6z" />
    <circle cx="9" cy="12" r="1.3" />
    <circle cx="14" cy="12" r="1.3" />
    <circle cx="11.5" cy="16" r="1.3" />
  </I>
);
export const IconRect = () => (
  <I>
    <rect x="3.5" y="6" width="17" height="12" rx="1.5" />
  </I>
);
export const IconEllipse = () => (
  <I>
    <ellipse cx="12" cy="12" rx="8.5" ry="6.5" />
  </I>
);
export const IconText = () => (
  <I>
    <path d="M5 5h14M12 5v14M9 19h6" />
  </I>
);
export const IconUndo = ({ flip }: { flip?: boolean }) => (
  <I>
    <g transform={flip ? 'translate(24 0) scale(-1 1)' : undefined}>
      <path d="M9 14L4 9l5-5" />
      <path d="M4 9h10.5a5.5 5.5 0 010 11H11" />
    </g>
  </I>
);
export const IconBestSeat = () => (
  <I>
    <circle cx="12" cy="12" r="7" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
  </I>
);
export const IconLine = () => (
  <I>
    <path d="M5 19L19 5" />
  </I>
);
export const IconImage = () => (
  <I>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <circle cx="9" cy="10" r="1.8" />
    <path d="M20.5 16l-5-5-8.5 8.5" />
  </I>
);
export const IconIcon = () => (
  <I>
    <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6L3.4 9.3l6-.7z" />
  </I>
);
export const IconDuplicate = () => (
  <I>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2M14 11v6M11 14h6" />
  </I>
);
export const IconCopy = () => (
  <I>
    <rect x="8" y="8" width="12" height="12" rx="2" />
    <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
  </I>
);
export const IconPaste = () => (
  <I>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1M9 4h6v2H9z" />
    <path d="M9 12h6M9 16h4" />
  </I>
);
export const IconFlip = ({ vertical }: { vertical?: boolean }) => (
  <I>
    <g transform={vertical ? 'rotate(90 12 12)' : undefined}>
      <path d="M12 3v18" strokeDasharray="2 2.5" />
      <path d="M9 6L3 18h6zM15 6l6 12h-6z" />
    </g>
  </I>
);
export const IconAlign = ({ kind }: { kind: Align }) => {
  const paths: Record<Align, string> = {
    left: 'M4 3v18M8 7h11M8 14h7',
    hcenter: 'M12 3v18M6 7h12M8 14h8',
    right: 'M20 3v18M5 7h11M9 14h7',
    top: 'M3 4h18M7 8v11M14 8v7',
    vcenter: 'M3 12h18M7 6v12M14 8v8',
    bottom: 'M3 20h18M7 5v11M14 9v7',
  };
  return (
    <I>
      <path d={paths[kind]} strokeWidth={2.2} />
    </I>
  );
};
export const IconDistribute = ({ vertical }: { vertical?: boolean }) => (
  <I>
    <g transform={vertical ? 'rotate(90 12 12)' : undefined}>
      <path d="M3 3v18M21 3v18" />
      <rect x="9" y="7" width="6" height="10" rx="1" />
    </g>
  </I>
);
export const IconSnap = () => (
  <I>
    <path d="M4 9h16M4 15h16M9 4v16M15 4v16" strokeWidth={1.3} />
    <circle cx="15" cy="15" r="2.6" fill="currentColor" stroke="none" />
  </I>
);
export const IconLabels = () => (
  <I>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M10 9.5l2-1.5v8M10 16h4" />
  </I>
);
export const IconFit = () => (
  <I>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </I>
);
