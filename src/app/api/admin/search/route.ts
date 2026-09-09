import { failure } from "@/lib/http";
import { adminSearch } from "@/modules/admin/search";
import { userPhoto, tourPhoto } from "@/modules/tours/presentation";
export async function GET(request: Request) {
  try {
    const result = await adminSearch(
      new URL(request.url).searchParams.get("q") ?? "",
    );
    return Response.json(
      {
        groups: [
          {
            label: "Usuarios",
            items: result.users.map((u) => ({
              id: `user-${u.id}`,
              name: u.name,
              detail: u.email,
              image: userPhoto(u),
              href: `/admin?section=users&id=${encodeURIComponent(u.id)}`,
            })),
          },
          {
            label: "Planes",
            items: result.plans.map((p) => ({
              id: `plan-${p.id}`,
              name: p.name,
              detail: p.provider.displayName,
              image: tourPhoto(p),
              href: `/admin?section=plans&id=${encodeURIComponent(p.id)}`,
            })),
          },
          {
            label: "Verificaciones",
            items: result.verifications.map((v) => ({
              id: `verification-${v.id}`,
              name: v.provider.displayName,
              detail: `${v.kind === "IDENTITY" ? "Identidad" : "Credencial profesional"} · ${{ NOT_STARTED: "Sin iniciar", PENDING: "Pendiente", APPROVED: "Aprobada", REJECTED: "Rechazada" }[v.status]}`,
              href: `/admin?section=verifications&id=${encodeURIComponent(v.id)}`,
            })),
          },
        ].filter((g) => g.items.length),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return failure(error);
  }
}
