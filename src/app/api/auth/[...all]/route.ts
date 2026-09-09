import { auth } from "@/modules/auth/auth";
import { passwordConfirmation } from "@/modules/auth/registration";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
export const GET = (request: Request) => auth().handler(request);
export async function POST(request: Request) {
  if (
    new URL(request.url).pathname.replace(/\/$/, "") ===
    "/api/auth/sign-up/email"
  ) {
    try {
      mutationOrigin(request);
      const body = (await jsonInput(request)) as Record<string, unknown>;
      passwordConfirmation.parse(body);
      delete body.confirmPassword;
      const headers = new Headers(request.headers);
      headers.delete("content-length");
      return auth().handler(
        new Request(request.url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }),
      );
    } catch (error) {
      return failure(error);
    }
  }
  return auth().handler(request);
}
