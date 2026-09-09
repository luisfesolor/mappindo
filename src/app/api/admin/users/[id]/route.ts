import { admin } from "@/modules/auth/authorization";
import { failure, mutationOrigin, jsonInput } from "@/lib/http";
import { moderate, moderationInput } from "@/modules/admin/moderation";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const user = await admin();
    const data = moderationInput.parse(await jsonInput(request));
    const { id } = await context.params;
    await moderate(user.id, "users", id, data);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
