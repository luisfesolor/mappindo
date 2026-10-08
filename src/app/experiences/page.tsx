import { Discovery } from "@/components/discovery";
import type { DiscoveryParams } from "@/modules/tours/discovery";
import { publicMetadata } from "@/lib/site-metadata";
import { homePath } from "@/modules/tours/home-url";
export async function generateMetadata({ searchParams }: { searchParams: Promise<DiscoveryParams> }) {
  const params = await searchParams;
  const metadata = publicMetadata("Explora planes", "Encuentra experiencias, recorridos y planes con guías y anfitriones locales. Elige qué descubrir en tu próxima visita.", homePath(params));
  return { ...metadata, ...(params.q || params.destination || params.category || params.sort ? { robots: { index: false, follow: true } } : {}) };
}
export default async function Experiences({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  return <Discovery params={await searchParams} />;
}
