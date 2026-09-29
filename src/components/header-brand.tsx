import Link from "next/link";
import Image from "next/image";

export function HeaderBrand() {
  return <Link className="brand-link" href="/" aria-label="Mappindo, inicio">
    <Image src="/brand/mappindo-logo-primary.svg" alt="Mappindo" width={180} height={(180 * 242.61) / 1004.13} priority />
  </Link>;
}
