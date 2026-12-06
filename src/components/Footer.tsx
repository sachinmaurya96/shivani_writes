import Link from "next/link";
import { nav, site } from "@/lib/site";
import { SocialLinks } from "./SocialLinks";

export function Footer() {
  return (
    <footer className="footer">
      <div className="footer__inner glass">
        <div>
          <p className="footer__name">{site.name}</p>
          <p className="footer__note">Written slowly, grown in public. © {new Date().getFullYear()}</p>
        </div>
        <ul className="footer__nav">
          {nav.map((n) => (
            <li key={n.href}>
              <Link href={n.href}>{n.label}</Link>
            </li>
          ))}
        </ul>
        <SocialLinks />
      </div>
    </footer>
  );
}
