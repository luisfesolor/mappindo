import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { Plus } from "lucide-react";
import { HeaderNav } from "./header-nav";
import { auth } from "@/modules/auth/auth";
import { db } from "@/lib/db";
import { userPhoto } from "@/modules/tours/presentation";
import { AccountPanel } from "./account-panel";
export async function SiteHeader() {
  const session = await auth().api.getSession({ headers: await headers() });
  const user = session
    ? await db().user.findUnique({
        where: { id: session.user.id },
        include: { provider: true },
      })
    : null;
  return (
    <header className="site-header">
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
        <Link
          className="button create-plan-cta"
          href="/provider/experiences/new"
        >
          <Plus size={18} />
          <span>Crear un plan</span>
        </Link>
        {user && !user.suspendedAt ? (
          <AccountPanel
            name={user.provider?.displayName ?? user.name}
            src={userPhoto(user)}
            presetId={user.avatarPresetId}
            profileType={
              user.provider
                ? user.provider.type === "LOCAL_HOST"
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
    </header>
  );
}
