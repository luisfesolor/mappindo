import Image from "next/image";
import Link from "next/link";
import { headers } from "next/headers";
import { Heart, Plus } from "lucide-react";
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
          src="/brand/logo.svg"
          alt="Mappindo"
          width={180}
          height={48}
          priority
        />
      </Link>
      <nav aria-label="Principal">
        <Link href="/hosts">Guías locales</Link>
        <Link href="/saved">
          <Heart size={18} />
          Guardados
        </Link>
      </nav>
      <div className="header-actions">
        <Link className="button secondary" href="/provider/experiences/new">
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
