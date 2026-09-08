import { actor } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };
export default async function ProviderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await actor();
  } catch (error) {
    if (error instanceof DomainError && error.status === 401)
      redirect("/login");
    throw error;
  }
  return children;
}
