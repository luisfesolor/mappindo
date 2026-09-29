import type { ReactNode } from "react";
import { AccentEnding } from "./accent-dot";

export function AuthShell({ eyebrow, title, accentSuffix, description, hint, secondary, children }: {
  eyebrow: string;
  title: string;
  accentSuffix?: string;
  description?: string;
  hint?: string;
  secondary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="wrap narrow page-shell auth-page">
      <p className="eyebrow">{eyebrow}</p>
      <h1><AccentEnding text={title} suffix={accentSuffix} /></h1>
      {description && <p className="auth-description">{description}</p>}
      {hint && <p className="auth-hint">{hint}</p>}
      {children}
      {secondary}
    </section>
  );
}
