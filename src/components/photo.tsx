"use client";
import Image from "next/image";
import { useState } from "react";
import { ImageIcon } from "lucide-react";
export function Photo({
  src,
  alt,
  className = "",
  priority = false,
  sizes = "(max-width: 760px) 100vw, 40vw",
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={`photo ${className}`}>
      {src && failed !== src ? (
        <Image
          unoptimized={
            !src.startsWith("/profile-covers/") && !src.startsWith("/demo/")
          }
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          onError={() => setFailed(src)}
        />
      ) : (
        <span className="photo-fallback">
          <ImageIcon size={26} />
          <span>Fotografía por añadir</span>
        </span>
      )}
    </div>
  );
}
