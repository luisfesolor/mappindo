import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { failure, mutationOrigin } from "@/lib/http";
import { limitActor } from "@/lib/rate-limit";
import { put } from "@/modules/storage/s3";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MESSAGE,
} from "@/modules/storage/validation";

export const runtime = "nodejs";

/** Same-origin fallback when the browser cannot PUT to the private R2 bucket. */
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "upload", 20);
    const { id } = await context.params;
    const intent = await db().uploadIntent.findFirst({
      where: { id, ownerId: user.id, completedAt: null },
    });
    if (!intent) throw new DomainError("Archivo no encontrado.", 404);
    if (intent.expiresAt.getTime() < Date.now())
      throw new DomainError(
        "La carga expiró. Selecciona de nuevo el archivo.",
        410,
      );
    if (intent.sizeBytes > MAX_UPLOAD_BYTES)
      throw new DomainError(MAX_UPLOAD_MESSAGE, 413);
    if (request.headers.get("content-type") !== intent.mimeType)
      throw new DomainError("El formato del archivo no coincide.", 422);
    const declaredSize = Number(request.headers.get("content-length"));
    if (declaredSize && declaredSize !== intent.sizeBytes)
      throw new DomainError("El tamaño del archivo no coincide.", 422);
    if (!request.body) throw new DomainError("No recibimos el archivo.", 422);
    const reader = request.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > intent.sizeBytes || size > MAX_UPLOAD_BYTES) {
        await reader.cancel();
        throw new DomainError(MAX_UPLOAD_MESSAGE, 413);
      }
      parts.push(value);
    }
    if (size !== intent.sizeBytes)
      throw new DomainError("El tamaño del archivo no coincide.", 422);
    await put(intent.temporaryKey, Buffer.concat(parts), intent.mimeType, true);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
