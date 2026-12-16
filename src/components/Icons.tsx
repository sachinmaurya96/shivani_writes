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

export function SnowflakeIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" fill="none">
        {[0, 60, 120].map((r) => (
          <g key={r} transform={`rotate(${r} 12 12)`}>
            <path d="M12 2.5v19" />
            <path d="M9.2 4.6 12 7l2.8-2.4M9.2 19.4 12 17l2.8 2.4" />
          </g>
        ))}
      </g>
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
export const ExternalIcon = (p: P) => <Line {...p} d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />;
export const CopyIcon = (p: P) => <Line {...p} d="M9 9h10v11H9zM5 15V4h10" />;
export const PlusIcon = (p: P) => <Line {...p} d="M12 5v14M5 12h14" />;
export const MinusIcon = (p: P) => <Line {...p} d="M5 12h14" />;
export const TrashIcon = (p: P) => <Line {...p} d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10.5 10.5v5M13.5 10.5v5" />;
export const EyeIcon = (p: P) => (
  <Line {...p} d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
);
export const EyeOffIcon = (p: P) => (
  <Line {...p} d="M4 4l16 16M10.6 6A9.8 9.8 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.6 7.3A15.6 15.6 0 0 0 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4.2-1M9.9 9.9a3 3 0 0 0 4.2 4.2" />
);
export const LogOutIcon = (p: P) => <Line {...p} d="M14 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10" />;
export const FilmIcon = (p: P) => <Line {...p} d="M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4" />;

/* the relaxation room */
function Solid({ size = 18, d }: P & { d: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d={d} />
    </svg>
  );
}
export const PlayIcon = (p: P) => <Solid {...p} d="M8 5.6c0-.8.9-1.3 1.6-.9l9.2 6.2c.6.4.6 1.3 0 1.7l-9.2 6.2c-.7.4-1.6-.1-1.6-.9V5.6Z" />;
export const PauseIcon = (p: P) => <Solid {...p} d="M7 5.5A1.5 1.5 0 0 1 8.5 4h1A1.5 1.5 0 0 1 11 5.5v13A1.5 1.5 0 0 1 9.5 20h-1A1.5 1.5 0 0 1 7 18.5v-13Zm6 0A1.5 1.5 0 0 1 14.5 4h1A1.5 1.5 0 0 1 17 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-1a1.5 1.5 0 0 1-1.5-1.5v-13Z" />;
export const PrevIcon = (p: P) => <Solid {...p} d="M6 5h2v14H6zM19 6.3v11.4c0 .8-.9 1.2-1.5.8l-8.3-5.7a1 1 0 0 1 0-1.6l8.3-5.7c.6-.4 1.5 0 1.5.8Z" />;
export const NextIcon = (p: P) => <Solid {...p} d="M16 5h2v14h-2zM5 6.3v11.4c0 .8.9 1.2 1.5.8l8.3-5.7a1 1 0 0 0 0-1.6L6.5 5.5C5.9 5.1 5 5.5 5 6.3Z" />;
export const ShuffleIcon = (p: P) => <Line {...p} d="M3 7h3.5c2.5 0 3.7 1.4 5 4.2s2.5 5.8 5 5.8H21M3 17h3.5c1.3 0 2.2-.4 3-1.2M14 8.2c.8-.8 1.7-1.2 3-1.2H21M18.5 4.5 21 7l-2.5 2.5M18.5 14.5 21 17l-2.5 2.5" />;
export const RepeatIcon = (p: P) => <Line {...p} d="M4 12V9.5A2.5 2.5 0 0 1 6.5 7H19M16 4l3 3-3 3M20 12v2.5a2.5 2.5 0 0 1-2.5 2.5H5M8 20l-3-3 3-3" />;
export const VolumeIcon = (p: P) => <Line {...p} d="m11 5-5 4H3v6h3l5 4V5ZM15.5 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />;
export const MuteIcon = (p: P) => <Line {...p} d="m11 5-5 4H3v6h3l5 4V5ZM16 9.5l5 5M21 9.5l-5 5" />;
export const MoonIcon = (p: P) => <Line {...p} d="M19.5 14.6A8 8 0 0 1 9.4 4.5 8 8 0 1 0 19.5 14.6Z" />;
export const HeadphonesIcon = (p: P) => (
  <Line {...p} d="M4 15v-3a8 8 0 0 1 16 0v3M4 15a2 2 0 0 1 2-2h1a1 1 0 0 1 1 1v5a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2v-3Zm16 0a2 2 0 0 0-2-2h-1a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1h1a2 2 0 0 0 2-2v-3Z" />
);
export const MusicIcon = (p: P) => <Line {...p} d="M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm10-2a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" />;
export const WindIcon = (p: P) => <Line {...p} d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7" />;
export const RainIcon = (p: P) => <Line {...p} d="M7 15a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.3 1.5A3.8 3.8 0 0 1 17.5 15H7ZM8 18l-1 2M12 18l-1 2M16 18l-1 2" />;
export const WavesIcon = (p: P) => <Line {...p} d="M3 8c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M3 13c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0M3 18c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0" />;
export const BowlIcon = (p: P) => <Line {...p} d="M3.5 11h17a8.5 8.5 0 0 1-17 0ZM8 19.5h8M15.5 4.5l3 4M12 3v5" />;
export const LinkIcon = (p: P) => <Line {...p} d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />;
export const QuoteIcon = (p: P) => <Solid {...p} d="M5 17h4.5v-4.6H6.7c0-2.1.9-3.5 2.8-4.1V6.2C6.6 6.8 5 9.1 5 12.6V17Zm9 0h4.5v-4.6h-2.8c0-2.1.9-3.5 2.8-4.1V6.2c-2.9.6-4.5 2.9-4.5 6.4V17Z" />;
export const ListIcon = (p: P) => <Line {...p} d="M9.5 6.5H20M9.5 12H20M9.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01" />;
export const NumberedListIcon = (p: P) => <Line {...p} d="M10 6.5h10M10 12h10M10 17.5h10M4 5.5l1.5-1v4M3.6 13.2a1.3 1.3 0 1 1 2.1 1L3.6 16.6h2.6" />;
export const DividerIcon = (p: P) => <Line {...p} d="M3.5 12h3M10.5 12h3M17.5 12h3" />;
export const SparkleIcon = (p: P) => <Line {...p} d="M12 3v4M12 17v4M3 12h4M17 12h4M12 7l1.5 3.5L17 12l-3.5 1.5L12 17l-1.5-3.5L7 12l3.5-1.5L12 7ZM18.5 4.5l1 1M4.5 18.5l1 1" />;
export const ShareIcon = (p: P) => <Line {...p} d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />;
export const CheckIcon = (p: P) => <Line {...p} d="m5 12.5 4.5 4.5L19 7.5" />;

export function GitHubIcon({ size = 18, className }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="currentColor"
        d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.9 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.63-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.75c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"
      />
    </svg>
  );
}
