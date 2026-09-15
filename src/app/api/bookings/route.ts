import { reserve } from "@/modules/bookings/service";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const booking = await reserve(await jsonInput(request));
    return Response.json({ id: booking.id }, { status: 201 });
  } catch (error) {
    return failure(error);
  }
}
