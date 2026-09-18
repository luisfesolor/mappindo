import "server-only";
import { ZodError } from "zod";
import { DomainError } from "./errors";
import { logger } from "./logger";
import { trustedAppOrigins } from "./development-origins";
export function mutationOrigin(request: Request) {
  if (!trustedAppOrigins().includes(request.headers.get("origin") ?? ""))
    throw new DomainError("Origen no permitido.", 403);
}
export async function jsonInput(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new DomainError("Usa JSON.", 415);
  const limit = 128000;
  if (Number(request.headers.get("content-length")) > limit)
    throw new DomainError("Contenido demasiado grande.", 413);
  const reader = request.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > limit) {
          await reader.cancel();
          throw new DomainError("Contenido demasiado grande.", 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
  }
  const body = Buffer.concat(chunks).toString("utf8");
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new DomainError("Contenido inválido.");
  }
}
export function failure(error: unknown) {
  if (error instanceof DomainError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError)
    return Response.json(
      { error: "Revisa los campos del formulario.", fields: error.flatten() },
      { status: 422 },
    );
  const requestId = crypto.randomUUID();
  logger.error(
    { requestId, errorType: error instanceof Error ? error.name : "unknown" },
    "Request failed",
  );
  return Response.json(
    {
      error: "No pudimos completar la operación. Inténtalo de nuevo.",
      requestId,
    },
    { status: 500 },
  );
}
