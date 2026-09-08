"use client";
import Image from "next/image";
import { useState } from "react";
import { ImageIcon } from "lucide-react";
export function Photo({
  src,
  alt,
  className = "",
  priority = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <div className={`photo ${className}`}>
      {src && failed !== src ? (
        <Image
          unoptimized
          src={src}
          alt={alt}
          fill
          sizes="(max-width: 760px) 100vw, 40vw"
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
