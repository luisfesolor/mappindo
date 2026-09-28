import { Discovery } from "@/components/discovery";
import { homePath, type HomeParams } from "@/modules/tours/home-url";
import { redirect } from "next/navigation";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<HomeParams>;
}) {
  return { alternates: { canonical: homePath(await searchParams) } };
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<HomeParams>;
}) {
  const params = await searchParams;
  if ("pageSize" in params) redirect(homePath(params));
  return <Discovery params={params} />;
}
