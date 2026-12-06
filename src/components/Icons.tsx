import type { SocialKey } from "@/lib/site";

type P = { size?: number; className?: string };

export function XIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.75 3h3.07l-6.71 7.67L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.18-8.2L2 3h6.34l4.37 5.78L17.75 3Zm-1.08 16.2h1.7L7.4 4.73H5.58l11.09 14.47Z"
      />
    </svg>
  );
}

export function LinkedInIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5ZM3 9.75h4v11H3v-11Zm6.5 0h3.83v1.5h.06c.53-1 1.84-1.75 3.4-1.75 3.64 0 4.21 2.2 4.21 5.06v6.19h-4v-5.49c0-1.31-.02-3-1.83-3-1.83 0-2.11 1.43-2.11 2.9v5.59h-4v-11Z"
      />
    </svg>
  );
}

export function SubstackIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M4 3h16v2.6H4V3Zm0 4.9h16v2.6H4V7.9Zm0 4.9h16V22l-8-4.4L4 22v-9.2Z" />
    </svg>
  );
}

export function MediumIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <ellipse cx="7" cy="12" rx="5.5" ry="5.8" fill="currentColor" />
      <ellipse cx="16.6" cy="12" rx="2.8" ry="5.4" fill="currentColor" />
      <ellipse cx="21.6" cy="12" rx="1" ry="4.8" fill="currentColor" />
    </svg>
  );
}

export function SocialIcon({ name, size }: { name: SocialKey; size?: number }) {
  switch (name) {
    case "x":
      return <XIcon size={size} />;
    case "linkedin":
      return <LinkedInIcon size={size} />;
    case "substack":
      return <SubstackIcon size={size} />;
    case "medium":
      return <MediumIcon size={size} />;
  }
}

export function BlossomIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {[0, 72, 144, 216, 288].map((r) => (
        <path
          key={r}
          transform={`rotate(${r} 12 12)`}
          fill="currentColor"
          d="M12 12c-2.2-1.6-3-4.2-2-6.6.4-.9 1.2-1.6 2-2l.5 1 .5-1c.8.4 1.6 1.1 2 2 1 2.4.2 5-2 6.6Z"
        />
      ))}
      <circle cx="12" cy="12" r="1.6" fill="#fff6c9" />
    </svg>
  );
}

export function LeafIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2l1.6 4.2 3-2-.6 3.8 4-1-2.2 3.4 3.2 1.2-3.6 2 1.4 2.8-4-.6L12 22l-2.8-6.2-4 .6 1.4-2.8-3.6-2 3.2-1.2L4 7l4 1-.6-3.8 3 2L12 2Z"
      />
    </svg>
  );
}

export function ArrowIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" d="M5 12h14m-5-5 5 5-5 5" />
    </svg>
  );
}

export function ChevronDownIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" d="m6 9 6 6 6-6" />
    </svg>
  );
}

/** Outline icons drawn on one 24px grid. */
function Line({ size = 18, d }: P & { d: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" fill="none" d={d} />
    </svg>
  );
}

export const CameraIcon = (p: P) => (
  <Line {...p} d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.6-2.2h5.8L16.5 7h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5v-9ZM12 16.2a3.4 3.4 0 1 0 0-6.8 3.4 3.4 0 0 0 0 6.8Z" />
);
export const PenIcon = (p: P) => <Line {...p} d="M14.5 5.5l4 4M4 20l1-4.5L15.8 4.7a1.8 1.8 0 0 1 2.5 0l1 1a1.8 1.8 0 0 1 0 2.5L8.5 19 4 20Z" />;
export const DownloadIcon = (p: P) => <Line {...p} d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 19.5h14" />;
export const UploadIcon = (p: P) => (
  <Line {...p} d="M4.5 6.5A1.5 1.5 0 0 1 6 5h12a1.5 1.5 0 0 1 1.5 1.5v11A1.5 1.5 0 0 1 18 19H6a1.5 1.5 0 0 1-1.5-1.5v-11ZM4.5 15.5l4-4 3.5 3.5 2.5-2.5 5 5M15.5 9.5h.01" />
);
export const TimerIcon = (p: P) => <Line {...p} d="M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 1.5M9.5 2.5h5" />;
export const CloseIcon = (p: P) => <Line {...p} d="M6 6l12 12M18 6 6 18" />;
export const RestartIcon = (p: P) => <Line {...p} d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v3.7h3.7" />;
export const PinIcon = (p: P) => <Line {...p} d="M9 4h6l-1 5 3 3v2H7v-2l3-3-1-5ZM12 14v6" />;
export const SearchIcon = (p: P) => <Line {...p} d="M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4" />;
