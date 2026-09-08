import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure } from "@/lib/http";
import { privateDownload } from "@/modules/storage/s3";
import { DomainError } from "@/lib/errors";
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await admin();
    const { id } = await context.params;
    const document = await db().verificationDocument.findUnique({
      where: { id },
    });
    if (!document) throw new DomainError("Documento no encontrado.", 404);
    await db().adminAction.create({
      data: {
        actorId: user.id,
        action: "DOCUMENT_ACCESSED",
        targetId: id,
        note: "Acceso temporal de 60 segundos",
      },
    });
    return new Response(null, {
      status: 302,
      headers: {
        Location: await privateDownload(document.objectKey),
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (error) {
    return failure(error);
  }
}
