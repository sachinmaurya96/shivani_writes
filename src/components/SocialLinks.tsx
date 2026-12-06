import { socials } from "@/lib/site";
import { SocialIcon } from "./Icons";

export function SocialLinks({ size = 18, className = "socials" }: { size?: number; className?: string }) {
  return (
    <ul className={className}>
      {socials.map((s) => (
        <li key={s.key}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={`${s.label}: ${s.handle}`} title={s.label}>
            <SocialIcon name={s.key} size={size} />
          </a>
        </li>
      ))}
    </ul>
  );
}
