import "server-only";
import { db } from "./db";
import { DomainError } from "./errors";
import { publicConsumerKey } from "./client-identity";
export async function limitActor(
  userId: string,
  operation: string,
  max: number,
  windowSeconds = 60,
) {
  const key = `app:${operation}:${userId}`;
  const now = BigInt(Date.now());
  const cutoff = now - BigInt(windowSeconds * 1000);
  const result = await db().$queryRaw<{ count: number }[]>`
 INSERT INTO "RateLimit" ("id","key","count","lastRequest") VALUES (${crypto.randomUUID()},${key},1,${now})
 ON CONFLICT ("key") DO UPDATE SET
 "count"=CASE WHEN "RateLimit"."lastRequest" < ${cutoff} THEN 1 ELSE "RateLimit"."count"+1 END,
 "lastRequest"=CASE WHEN "RateLimit"."lastRequest" < ${cutoff} THEN ${now} ELSE "RateLimit"."lastRequest" END
 RETURNING "count"`;
  if (result[0].count > max)
    throw new DomainError(
      "Has realizado varias solicitudes. Espera un minuto e inténtalo de nuevo.",
      429,
    );
}

export async function limitPublicRequest(
  request: Request,
  operation: string,
  perConsumer: number,
  global: number,
) {
  // Rejected requests must not drain the shared budget for other visitors.
  await limitActor(publicConsumerKey(request.headers), `${operation}-consumer`, perConsumer);
  await limitActor("public", operation, global);
}
