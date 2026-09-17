import { Discovery } from "@/components/discovery";
import type { DiscoveryParams } from "@/modules/tours/discovery";
export const metadata = { alternates: { canonical: "/" } };
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  return <Discovery params={await searchParams} />;
}
