import { providerActor } from "@/modules/auth/authorization";
import { limitActor } from "@/lib/rate-limit";
import { failure } from "@/lib/http";
import { searchPlaces, validateSearch } from "@/modules/maps/maptiler";
export async function GET(request: Request) {
  try {
    const user = await providerActor();
    const params = new URL(request.url).searchParams;
    const input = {
      query: params.get("q") ?? "",
      city: params.get("city") ?? "",
    };
    validateSearch(input);
    await limitActor(user.id, "maps-search", 40);
    return Response.json(await searchPlaces(input), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const response = failure(error);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
