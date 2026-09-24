import { revalidatePath } from "next/cache";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { createLegalDraft, publishLegalDraft, saveLegalDraft } from "@/modules/legal/service";
import { legalKey, legalDocuments } from "@/modules/legal/constants";
import { z } from "zod";

const payload = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), key: z.string() }),
  z.object({ action: z.literal("save"), id: z.string(), title: z.string(), revisionLabel: z.string(), publicVersion: z.string().nullable(), effectiveAt: z.string().nullable(), body: z.string() }),
  z.object({ action: z.literal("publish"), id: z.string(), confirmPendingFields: z.boolean() }),
]);
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const input = payload.parse(await jsonInput(request));
    let version;
    if (input.action === "create") {
      const key = legalKey(input.key);
      if (!key) return Response.json({ error: "Documento desconocido." }, { status: 404 });
      version = await createLegalDraft(key);
    } else if (input.action === "save") version = await saveLegalDraft(input.id, input);
    else version = await publishLegalDraft(input.id, input.confirmPendingFields);
    revalidatePath("/admin");
    revalidatePath(legalDocuments[version.documentKey].path);
    return Response.json({ id: version.id, status: version.status });
  } catch (error) { return failure(error); }
}
