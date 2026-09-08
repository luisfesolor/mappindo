import { AuthForm } from "@/components/auth-form";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <section className="wrap narrow">
      <h1>Elige una nueva contraseña.</h1>
      <AuthForm mode="reset" token={token} />
    </section>
  );
}
