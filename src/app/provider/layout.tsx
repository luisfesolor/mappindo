import { providerPage } from "@/modules/auth/page-access";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function ProviderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await providerPage("/provider/experiences/new");
  return children;
}
