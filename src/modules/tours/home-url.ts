import type { DiscoveryParams } from "./discovery";
import { pageNumber } from "@/lib/pagination";

export type HomeParams = DiscoveryParams & { pageSize?: string };
export function homePath(params: HomeParams) {
  const query = new URLSearchParams();
  for (const key of ["q", "destination", "category", "sort"] as const) {
    if (typeof params[key] === "string" && params[key]!.trim())
      query.set(key, params[key]!.trim());
  }
  if (pageNumber(params.page) > 1)
    query.set("page", String(pageNumber(params.page)));
  return query.size ? `/?${query}` : "/";
}

export function cityPath(slug: string, params: HomeParams = {}) {
  const query = homePath({ ...params, destination: undefined }).slice(1);
  return `/experiences/${encodeURIComponent(slug)}${query}`;
}
