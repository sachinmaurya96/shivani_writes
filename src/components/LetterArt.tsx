import Link from "next/link";
import { formatDate } from "@/lib/format";
import type { Post } from "@/lib/types";
import { ArrowIcon, BlossomIcon } from "./Icons";

function FujiStamp() {
  const perforations = [];
  for (let i = 0; i <= 10; i++) {
    perforations.push(<circle key={`t${i}`} cx={3 + i * 5.4} cy={3} r={1.6} />, <circle key={`b${i}`} cx={3 + i * 5.4} cy={69} r={1.6} />);
  }
  for (let i = 1; i < 13; i++) {
    perforations.push(<circle key={`l${i}`} cx={3} cy={3 + i * 5.5} r={1.6} />, <circle key={`r${i}`} cx={57} cy={3 + i * 5.5} r={1.6} />);
  }
  return (
    <svg className="letter__stamp" viewBox="0 0 60 72">
      <rect x="3" y="3" width="54" height="66" fill="#fffaf3" />
      <rect x="8" y="8" width="44" height="56" fill="#fbe1e8" />
      <circle cx="39" cy="22" r="7" fill="#e5546f" />
      <path d="M8 56 26 30l4 3.6 4-4.6L52 56v8H8Z" fill="#7186b5" />
      <path d="M26 30l4 3.6 4-4.6-2.7-3.2h-2.4Z" fill="#fff" />
      <path d="M8 58c8-3 14-1 22 1s14 2 22-1v6H8Z" fill="#f4a3b9" />
      <g fill="#fffdf8">{perforations}</g>
    </svg>
  );
}

function PressedBlossom() {
  return (
    <svg className="letter__blossom" viewBox="0 0 40 40">
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} transform={`rotate(${r} 20 20)`} d="M20 20c-4-3-5.6-8-3.6-12.4.7-1.6 2-2.6 3.1-3.3l.5 1.6.5-1.6c1.1.7 2.4 1.7 3.1 3.3C25.6 12 24 17 20 20Z" />
      ))}
      <circle cx="20" cy="20" r="2.4" fill="#f2c46d" />
    </svg>
  );
}

/** The pinned piece as a letter tucked in an envelope. Hover and it slides out. */
export function LetterArt({ post, href, external }: { post: Post; href: string; external: boolean }) {
  const opening = post.body?.[0] ?? post.excerpt;
  const inner = (
    <>
      <span className="envelope" aria-hidden="true">
        <span className="envelope__back" />
        <span className="envelope__flap" />
        <span className="letter">
          <span className="letter__date">{formatDate(post.date)}</span>
          <span className="letter__greeting">Dear reader,</span>
          <span className="letter__text">{opening}</span>
          <span className="letter__sign">Shivani</span>
          <FujiStamp />
          <PressedBlossom />
        </span>
        <span className="envelope__pocket" />
        <span className="envelope__seal">
          <BlossomIcon size={20} />
        </span>
      </span>
      <span className="letter-art__cue" aria-hidden="true">
        Open the letter <ArrowIcon />
      </span>
    </>
  );
  const label = `Read “${post.title}”`;
  return external ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="letter-art" aria-label={label}>
      {inner}
    </a>
  ) : (
    <Link href={href} className="letter-art" aria-label={label}>
      {inner}
    </Link>
  );
}
