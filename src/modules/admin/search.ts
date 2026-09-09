import "server-only";
import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
export async function adminSearch(raw: string) {
  await admin();
  const q = raw.trim().slice(0, 100);
  if (q.length < 2)
    return { users: [], plans: [], providers: [], verifications: [] };
  const contains = { contains: q, mode: "insensitive" as const };
  const [users, plans, providers, verifications] = await Promise.all([
    db().user.findMany({
      where: { OR: [{ name: contains }, { email: contains }] },
      select: {
        id: true,
        name: true,
        email: true,
        avatarPresetId: true,
        avatarMode: true,
        photoKey: true,
        image: true,
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 5,
    }),
    db().tour.findMany({
      where: { name: contains },
      select: {
        id: true,
        name: true,
        coverPhotoUrl: true,
        provider: { select: { displayName: true } },
        images: {
          select: { objectKey: true, alt: true },
          orderBy: { position: "asc" },
          take: 1,
        },
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take: 5,
    }),
    db().providerProfile.findMany({
      where: { displayName: contains },
      select: { id: true, userId: true, displayName: true },
      orderBy: [{ displayName: "asc" }, { id: "asc" }],
      take: 5,
    }),
    db().providerVerification.findMany({
      where: {
        provider: {
          OR: [{ displayName: contains }, { user: { email: contains } }],
        },
      },
      select: {
        id: true,
        kind: true,
        status: true,
        provider: { select: { displayName: true } },
      },
      orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
      take: 5,
    }),
  ]);
  return { users, plans, providers, verifications };
}
