import "server-only";
import { ZodError } from "zod";
import { DomainError } from "./errors";
import { logger } from "./logger";
export function mutationOrigin(request: Request) {
  if (request.headers.get("origin") !== process.env.APP_ORIGIN)
    throw new DomainError("Origen no permitido.", 403);
}
export async function jsonInput(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new DomainError("Usa JSON.", 415);
  const body = await request.text();
  if (Buffer.byteLength(body) > 128000)
    throw new DomainError("Contenido demasiado grande.", 413);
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
