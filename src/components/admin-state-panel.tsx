import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { AdminUserState } from "./admin-user-state";
export async function AdminStatePanel({ userId }: { userId: string }) {
  const actor = await admin();
  const user = await db().user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      suspendedAt: true,
      roles: { select: { role: true } },
      provider: {
        select: {
          type: true,
          verifications: { select: { kind: true, status: true } },
        },
      },
    },
  });
  if (!user) return null;
  return (
    <AdminUserState
      id={user.id}
      self={actor.id === user.id}
      suspended={Boolean(user.suspendedAt)}
      roles={user.roles.map((r) => r.role)}
      provider={user.provider}
    />
  );
}
