import { admin } from "@/modules/auth/authorization";
import { failure, mutationOrigin, jsonInput } from "@/lib/http";
import { changeUserState, userStateInput } from "@/modules/admin/user-state";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const actor = await admin();
    const input = userStateInput.parse(await jsonInput(request));
    const { id } = await context.params;
    await changeUserState(actor.id, id, input);
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
