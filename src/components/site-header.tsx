import { publicProviderType } from "@/modules/providers/public-type";
import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { CreatePlanCTA } from "./create-plan-cta";
import { HeaderNav } from "./header-nav";
import { auth } from "@/modules/auth/auth";
import { trustedAuthHeaders } from "@/lib/client-identity";
import { db } from "@/lib/db";
import { userPhoto } from "@/modules/tours/presentation";
import { AccountPanel } from "./account-panel";
import { StickySiteHeader } from "./sticky-site-header";
export async function SiteHeader() {
  const session = await auth().api.getSession({ headers: trustedAuthHeaders(await headers()) });
  const user = session
    ? await db().user.findUnique({
        where: { id: session.user.id },
        include: {
          provider: {
            include: {
              verifications: { select: { kind: true, status: true } },
            },
          },
        },
      })
    : null;
  return (
    <StickySiteHeader>
      <Link className="brand-link" href="/" aria-label="Mappindo, inicio">
        <Image
          src="/brand/mappindo-logo-primary.svg"
          alt="Mappindo"
          width={180}
          height={(180 * 242.61) / 1004.13}
          priority
        />
      </Link>
      <HeaderNav />
      <div className="header-actions">
        <CreatePlanCTA />
        {user && !user.suspendedAt ? (
          <AccountPanel
            name={user.provider?.displayName ?? user.name}
            src={userPhoto(user)}
            presetId={user.avatarPresetId}
            profileType={
              user.provider
                ? publicProviderType(user.provider) === "LOCAL_HOST"
                  ? "Anfitrión local"
                  : "Guía profesional"
                : undefined
            }
            profileHref={user.provider ? "/provider" : "/profile"}
          />
        ) : (
          <Link href="/login">Entrar</Link>
        )}
      </div>
    </StickySiteHeader>
  );
}
