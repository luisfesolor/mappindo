import Image from "next/image";
import { languageInfo } from "@/modules/providers/languages";
export function Language({ code }: { code: string }) {
  const info = languageInfo[code];
  return (
    <span
      className="language-chip"
      aria-label={info?.label ?? code}
      title={info?.label ?? code}
    >
      {info && (
        <span className="language-flag"><Image src={`/flags/${info.flag}.svg`} width={24} height={22} alt="" /></span>
      )}
      {code.toUpperCase()}
    </span>
  );
}
export function Languages({ codes }: { codes: string[] }) {
  return (
    <span className="languages" aria-label="Idiomas">
      {codes.map((code) => (
        <Language key={code} code={code} />
      ))}
    </span>
  );
}
