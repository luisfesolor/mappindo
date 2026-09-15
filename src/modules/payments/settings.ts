import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import { limitActor } from "@/lib/rate-limit";
import { paymentCollectionState } from "./collection-state";
export async function getPaymentCollectionState() {
  const settings = await db().platformSettings.findUnique({
    where: { id: "platform" },
  });
  return paymentCollectionState(settings?.onlinePaymentsEnabled ?? false);
}
export async function savePaymentSettings(input: unknown) {
  const user = await admin();
  await limitActor(user.id, "payment-settings", 20);
  const data = z
    .object({ onlinePaymentsEnabled: z.boolean() })
    .strict()
    .parse(input);
  return db().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "PlatformSettings" WHERE id = 'platform' FOR UPDATE`;
    const previous = await tx.platformSettings.findUniqueOrThrow({
      where: { id: "platform" },
    });
    if (previous.onlinePaymentsEnabled !== data.onlinePaymentsEnabled) {
      await tx.platformSettings.update({ where: { id: "platform" }, data });
      await tx.adminAction.create({
        data: {
          actorId: user.id,
          action: "PAYMENT_SETTINGS_UPDATED",
          targetId: "platform",
          note: `onlinePaymentsEnabled: ${previous.onlinePaymentsEnabled} → ${data.onlinePaymentsEnabled}; integrationReady: false; effective: false`,
        },
      });
    }
    return paymentCollectionState(data.onlinePaymentsEnabled);
  });
}
