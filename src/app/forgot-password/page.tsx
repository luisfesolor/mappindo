import { AuthForm } from "@/components/auth-form";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <section className="wrap narrow">
      <p className="eyebrow">MAPPINDO</p>
      <h1>Recupera tu acceso.</h1>
      <AuthForm mode="forgot" />
    </section>
  );
}
