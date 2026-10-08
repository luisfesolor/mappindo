import { Discovery } from "@/components/discovery";
import { homePath, type HomeParams } from "@/modules/tours/home-url";
import { redirect } from "next/navigation";
import { publicMetadata, siteTitle, siteDescription } from "@/lib/site-metadata";
import { StructuredData } from "@/components/structured-data";
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<HomeParams>;
}) {
  const params = await searchParams;
  const metadata = publicMetadata(siteTitle, siteDescription, homePath(params));
  return { ...metadata, title: { absolute: siteTitle }, ...(params.q || params.destination || params.category || params.sort ? { robots: { index: false, follow: true } } : {}) };
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<HomeParams>;
}) {
  const params = await searchParams;
  if ("pageSize" in params) redirect(homePath(params));
  return <><StructuredData data={{ "@context": "https://schema.org", "@type": "WebSite", name: "Mappindo", url: process.env.APP_ORIGIN || "http://localhost:3000", inLanguage: "es-CO" }} /><Discovery params={params} /></>;
}
