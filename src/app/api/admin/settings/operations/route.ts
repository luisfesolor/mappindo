import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { saveOperationalSettings } from "@/modules/platform/operations";

export async function PATCH(request: Request) {
  try {
    mutationOrigin(request);
    return Response.json(await saveOperationalSettings(await jsonInput(request)));
  } catch (error) {
    return failure(error);
  }
}
