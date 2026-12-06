import { socials } from "@/lib/site";
import type { Post } from "@/lib/types";
import { SocialIcon } from "./Icons";

export function PlatformTag({ platform }: { platform: Post["platform"] }) {
  const s = socials.find((x) => x.key === platform)!;
  return (
    <span className="platform" data-platform={platform}>
      <SocialIcon name={platform} size={13} />
      {s.label}
    </span>
  );
}

export const platformName = (p: Post["platform"]) => socials.find((s) => s.key === p)!.label;
