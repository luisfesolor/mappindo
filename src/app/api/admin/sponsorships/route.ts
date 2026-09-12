import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { saveSponsorship } from "@/modules/sponsorships/service";
import { revalidatePath } from "next/cache";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const result = await saveSponsorship(await jsonInput(request));
    revalidatePath("/");
    revalidatePath("/admin");
    return Response.json(result);
  } catch (error) {
    return failure(error);
  }
}
