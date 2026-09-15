import { calculateWalkingRoute } from "@/modules/maps/routing";
import { routeInput } from "@/modules/maps/route-data";
import { limitActor } from "@/lib/rate-limit";
import { failure, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    if (!request.headers.get("content-type")?.includes("application/json"))
      throw new DomainError("Usa JSON.", 415);
    // Bound the stream, not only Content-Length (which a caller can omit).
    const reader = request.body?.getReader();
    if (!reader) throw new DomainError("Contenido inválido.");
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 8192) {
        await reader.cancel();
        throw new DomainError("Contenido demasiado grande.", 413);
      }
      chunks.push(value);
    }
    let body: unknown;
    try {
      body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    } catch {
      throw new DomainError("Contenido inválido.");
    }
    const input = routeInput.parse(body);
    // Shared public budget cannot be bypassed by spoofing an IP header. MVP: 30 routes/minute.
    await limitActor("public", "maps-route", 30);
    return Response.json(await calculateWalkingRoute(input), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    const response = failure(error);
    response.headers.set("Cache-Control", "no-store");
    return response;
  }
}
