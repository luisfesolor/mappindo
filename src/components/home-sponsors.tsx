import Image from "next/image";
import { publicImage } from "@/modules/storage/s3";
import { liveSponsorships } from "@/modules/sponsorships/service";
import type { SponsorPlacement } from "@/generated/prisma/client";
export async function HomeSponsors() {
  const campaigns = await liveSponsorships();
  const items = campaigns.flatMap((c) =>
    c.creatives.map((a) => ({
      placement: a.placement,
      url: publicImage(a.asset.objectKey),
      alt: a.altText,
      href: a.targetUrl || c.clickUrl || c.sponsor.websiteUrl,
    })),
  );
  function creative(placement: SponsorPlacement) {
    const item = items.find((a) => a.placement === placement);
    if (!item?.url) return null;
    const link = (
      <a
        className={`sponsor-placement sponsor-${placement}`}
        href={item.href}
        target="_blank"
        rel="sponsored noopener noreferrer"
      >
        <span>
          {placement === "HOME_SPONSOR_STRIP"
            ? "Patrocinado por"
            : "Publicidad"}
        </span>
        <Image
          src={item.url}
          alt={item.alt}
          width={placement.includes("RAIL") ? 160 : 320}
          height={placement.includes("RAIL") ? 600 : 100}
          unoptimized
        />
      </a>
    );
    return placement.includes("RAIL") ? (
      <div className={`sponsor-rail-track sponsor-track-${placement}`}>{link}</div>
    ) : link;
  }
  if (!items.length) return null;
  return (
    <>
      <div className="sponsor-inline">
        {creative("HOME_SPONSOR_STRIP")}
        {creative("HOME_MOBILE_BANNER")}
      </div>
      {creative("HOME_RAIL_LEFT")}
      {creative("HOME_RAIL_RIGHT")}
    </>
  );
}
