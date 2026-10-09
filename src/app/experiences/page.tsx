import { permanentRedirect } from "next/navigation";
import type { DiscoveryParams } from "@/modules/tours/discovery";
import { homePath } from "@/modules/tours/home-url";
export default async function Experiences({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  permanentRedirect(homePath(await searchParams));
}
