"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";
export function Logout() {
  const router = useRouter();
  return (
    <button
      className="secondary"
      onClick={async () => {
        const r = await authClient.signOut();
        if (!r.error) router.push("/");
      }}
    >
      Salir
    </button>
  );
}
