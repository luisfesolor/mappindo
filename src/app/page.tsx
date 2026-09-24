import { Discovery } from "@/components/discovery";
import type { DiscoveryParams } from "@/modules/tours/discovery";
import { catalogPageSize, pageNumber } from "@/lib/pagination";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["q", "destination", "category", "sort"] as const) {
    if (typeof params[key] === "string" && params[key]!.trim())
      query.set(key, params[key]!.trim());
  }
  if (params.pageSize)
    query.set("pageSize", String(catalogPageSize(params.pageSize)));
  if (pageNumber(params.page) > 1)
    query.set("page", String(pageNumber(params.page)));
  return { alternates: { canonical: query.size ? `/?${query}` : "/" } };
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<DiscoveryParams>;
}) {
  return <Discovery params={await searchParams} />;
}
