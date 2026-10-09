import { Discovery } from "@/components/discovery";
import { homePath, type HomeParams } from "@/modules/tours/home-url";
import { redirect } from "next/navigation";
import { publicMetadata, publicSiteUrl, siteTitle, siteDescription } from "@/lib/site-metadata";
import { StructuredData } from "@/components/structured-data";
import { siteContact } from "@/lib/site-contact";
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
  return <><StructuredData data={{
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${publicSiteUrl("/")}#organization`, name: "Mappindo", url: publicSiteUrl("/"), logo: publicSiteUrl("/brand/social-card.png"), email: siteContact.general },
      { "@type": "WebSite", "@id": `${publicSiteUrl("/")}#website`, name: "Mappindo", url: publicSiteUrl("/"), inLanguage: "es-CO", publisher: { "@id": `${publicSiteUrl("/")}#organization` } },
    ],
  }} /><Discovery params={params} /></>;
}
