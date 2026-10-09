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
  width,
  height,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
  width?: number;
  height?: number;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={`photo ${className}`}>
      {src && failed !== src ? (
        <Image
          unoptimized={
            !src.startsWith("/profile-covers/") && !src.startsWith("/demo/") && !src.startsWith("/travel/")
          }
          src={src}
          alt={alt}
          {...(width && height ? { width, height } : { fill: true })}
          sizes={sizes}
          priority={priority}
          fetchPriority={priority ? "high" : undefined}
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
