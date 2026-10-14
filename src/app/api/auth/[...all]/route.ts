import { auth } from "@/modules/auth/auth";
import { passwordConfirmation } from "@/modules/auth/registration";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { trustedAuthHeaders } from "@/lib/client-identity";
import { actor } from "@/modules/auth/authorization";
import { signupVersions, validateSignupLegal } from "@/modules/legal/signup";
import { readOperationalSettings, requireEnabled } from "@/modules/platform/operations";
const safeRequest = (request: Request) => {
  const body =
    request.method === "GET" || request.method === "HEAD" ? null : request.body;
  return new Request(request.url, {
    method: request.method,
    headers: trustedAuthHeaders(request.headers),
    ...(body ? { body, duplex: "half" as const } : {}),
    signal: request.signal,
  } as RequestInit & { duplex?: "half" });
};
export const GET = (request: Request) => auth().handler(safeRequest(request));
export async function POST(request: Request) {
  const pathname = new URL(request.url).pathname.replace(/\/$/, "");
  if (pathname === "/api/auth/change-password") {
    try {
      mutationOrigin(request);
      await actor();
      return await auth().handler(safeRequest(request));
    } catch (error) { return failure(error); }
  }
  if (pathname === "/api/auth/send-verification-email") {
    try {
      // This is a public mail-triggering action: require our origin even without
      // a session cookie. Better Auth still validates input and owns the token,
      // generic response and database rate limit.
      mutationOrigin(request);
      return await auth().handler(safeRequest(request));
    } catch (error) {
      return failure(error);
    }
  }
  if (
    pathname === "/api/auth/sign-up/email"
  ) {
    try {
      mutationOrigin(request);
      requireEnabled((await readOperationalSettings()).registrationsEnabled, "Los nuevos registros están temporalmente pausados.");
      const body = (await jsonInput(request)) as Record<string, unknown>;
      passwordConfirmation.parse(body);
      const versions = await validateSignupLegal(body);
      delete body.confirmPassword;
      delete body.acceptUserTerms;
      delete body.acceptPrivacyPolicy;
      delete body.userTermsVersionId;
      delete body.privacyPolicyVersionId;
      const headers = trustedAuthHeaders(request.headers);
      headers.delete("content-length");
      return signupVersions.run(versions, () => auth().handler(
        new Request(request.url, {
          method: "POST",
          headers,
          body: JSON.stringify(body),
        }),
      ));
    } catch (error) {
      return failure(error);
    }
  }
  return auth().handler(safeRequest(request));
}
