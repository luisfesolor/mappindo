import { revalidatePath } from "next/cache";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { savePaymentSettings } from "@/modules/payments/settings";
export async function PATCH(request: Request) {
  try {
    mutationOrigin(request);
    const state = await savePaymentSettings(await jsonInput(request));
    revalidatePath("/admin");
    return Response.json(state);
  } catch (error) {
    return failure(error);
  }
}
