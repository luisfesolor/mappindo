import { AuthForm } from "@/components/auth-form";
export const metadata = { robots: { index: false, follow: false } };
import { safeReturnTo } from "@/modules/auth/return-to";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const returnTo = safeReturnTo((await searchParams).returnTo);
  return (
    <section className="wrap narrow">
      <p className="eyebrow">MAPPINDO</p>
      <h1>Qué bueno verte.</h1>
      <AuthForm mode="login" returnTo={returnTo} />
    </section>
  );
}
