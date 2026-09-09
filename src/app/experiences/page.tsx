import { Discovery } from "@/components/discovery";
import type { DiscoveryParams } from "@/modules/tours/discovery";
export const metadata = { title: "Explora planes" };
export default async function Experiences({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  return <Discovery params={await searchParams} />;
}
