import { NextRequest } from "next/server";
import { hostSuggestions } from "@/modules/providers/catalog";
import { limitPublicRequest } from "@/lib/rate-limit";
import { failure } from "@/lib/http";

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get("q") ?? "")
    .trim()
    .slice(0, 80);
  if (query.length < 2) return Response.json([]);
  try {
    await limitPublicRequest(request, "host-suggestions", 30, 120);
    return Response.json(await hostSuggestions(query), {
      headers: { "Cache-Control": "public, max-age=30" },
    });
  } catch (error) {
    return failure(error);
  }
}
