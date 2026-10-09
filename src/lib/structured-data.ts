import { publicSiteUrl, publicSocialImageUrl } from "./site-metadata";

type PublicStop = {
  name: string;
  description: string;
  address: string;
};

type PublicTrip = {
  name: string;
  description: string;
  city: string;
  citySlug: string;
  slug: string;
  priceCop: number;
  stops: PublicStop[];
  provider: { id: string; displayName: string };
};

function publicPlace(stop: PublicStop) {
  return {
    "@type": "Place",
    name: stop.name,
    ...(stop.description ? { description: stop.description } : {}),
    ...(stop.address ? { address: stop.address } : {}),
  };
}

/** Only fields already visible on the public plan; no assumed stock or ratings. */
export function touristTripData(trip: PublicTrip, image?: string, hasCityPage = false) {
  const url = publicSiteUrl(`/experiences/${encodeURIComponent(trip.citySlug)}/${encodeURIComponent(trip.slug)}`);
  const hostUrl = publicSiteUrl(`/hosts/${encodeURIComponent(trip.provider.id)}`);
  const provider = {
    "@type": "Person",
    "@id": `${hostUrl}#provider`,
    name: trip.provider.displayName,
    url: hostUrl,
  };
  const photo = publicSocialImageUrl(image);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TouristTrip",
        "@id": `${url}#trip`,
        url,
        mainEntityOfPage: url,
        name: trip.name,
        description: trip.description,
        ...(photo ? { image: photo } : {}),
        provider,
        ...(trip.stops.length ? {
          tripOrigin: publicPlace(trip.stops[0]),
          itinerary: {
            "@type": "ItemList",
            itemListOrder: "https://schema.org/ItemListOrderAscending",
            numberOfItems: trip.stops.length,
            itemListElement: trip.stops.map((stop, index) => ({
              "@type": "ListItem",
              position: index + 1,
              item: publicPlace(stop),
            })),
          },
        } : {}),
        ...(Number.isInteger(trip.priceCop) && trip.priceCop > 0 ? {
          offers: {
            "@type": "Offer",
            url,
            price: trip.priceCop,
            priceCurrency: "COP",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: trip.priceCop,
              priceCurrency: "COP",
              unitText: "persona",
            },
            seller: provider,
          },
        } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { name: "Mappindo", item: publicSiteUrl("/") },
          ...(hasCityPage ? [{ name: trip.city, item: publicSiteUrl(`/experiences/${encodeURIComponent(trip.citySlug)}`) }] : []),
          { name: trip.name, item: url },
        ].map((item, index) => ({ "@type": "ListItem", position: index + 1, ...item })),
      },
    ],
  };
}

type PublicHost = {
  id: string;
  displayName: string;
  bio: string;
  languages: string[];
};

/** The caller supplies a custom profile photo only, never a preset/placeholder. */
export function publicHostData(host: PublicHost, customPhoto?: string) {
  const url = publicSiteUrl(`/hosts/${encodeURIComponent(host.id)}`);
  const image = publicSocialImageUrl(customPhoto);
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    "@id": `${url}#profile`,
    url,
    name: host.displayName,
    mainEntity: {
      "@type": "Person",
      "@id": `${url}#provider`,
      name: host.displayName,
      url,
      ...(host.bio ? { description: host.bio } : {}),
      ...(host.languages.length ? { knowsLanguage: host.languages } : {}),
      ...(image ? { image } : {}),
    },
  };
}

export function metadataExcerpt(text: string, limit = 160) {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= limit) return normalized;
  const shortened = normalized.slice(0, limit - 1);
  const boundary = shortened.lastIndexOf(" ");
  return `${boundary > limit / 2 ? shortened.slice(0, boundary) : shortened}…`;
}
