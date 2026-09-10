import { revalidatePath } from "next/cache";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import {
  saveHomeContent,
  searchFeaturedPlans,
} from "@/modules/content/service";
export async function GET(request: Request) {
  try {
    const q = (new URL(request.url).searchParams.get("q") ?? "")
      .trim()
      .slice(0, 100);
    return Response.json(
      { plans: await searchFeaturedPlans(q) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    await saveHomeContent(await jsonInput(request));
    revalidatePath("/");
    revalidatePath("/admin");
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
