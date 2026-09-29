import Link from "next/link";
import { ArrowLeft, KeyRound, MailCheck, UserPlus, type LucideIcon } from "lucide-react";

type Item = { href: string; label: string; icon: LucideIcon };

export function AuthSecondaryNav({ items }: { items: Item[] }) {
  return <nav className="auth-secondary-nav" aria-label="Otras opciones de acceso">
    {items.map(({ href, label, icon: Icon }, index) => <span className="auth-secondary-item" key={`${href}-${label}`}>
      {index > 0 && <span className="auth-secondary-divider" aria-hidden="true">|</span>}
      <Link href={href}><Icon size={16} strokeWidth={1.8} aria-hidden="true" />{label}</Link>
    </span>)}
  </nav>;
}

export const authSecondaryIcons = { ArrowLeft, KeyRound, MailCheck, UserPlus };
