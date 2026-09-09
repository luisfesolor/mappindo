"use client";
import { presetAvatar } from "@/modules/auth/avatars";
import Image from "next/image";
import { useState } from "react";
export function ProviderAvatar({
  name,
  src,
  large = false,
  presetId = "avatar_01",
}: {
  name: string;
  src?: string | null;
  large?: boolean;
  presetId?: string;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const fallback = presetAvatar(presetId);
  const imageSrc =
    src && !failed.includes(src)
      ? src
      : !failed.includes(fallback)
        ? fallback
        : undefined;
  return (
    <span className={`provider-avatar${large ? " large" : ""}`}>
      {imageSrc ? (
        <Image
          unoptimized={!imageSrc.startsWith("/avatars/")}
          src={imageSrc}
          alt={name}
          fill
          sizes={large ? "96px" : "28px"}
          onError={() => setFailed((old) => [...old, imageSrc])}
        />
      ) : (
        <span aria-label={name}>
          {name
            .split(" ")
            .filter(Boolean)
            .slice(0, 2)
            .map((s) => s[0])
            .join("")
            .toUpperCase()}
        </span>
      )}
    </span>
  );
}
