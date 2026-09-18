import Image from "next/image";
import { languageInfo } from "@/modules/providers/languages";
export function Language({ code, fullName = false }: { code: string; fullName?: boolean }) {
  const info = languageInfo[code];
  return (
    <span
      className="language-chip"
      aria-label={info?.label ?? code}
      title={info?.label ?? code}
    >
      {info && (
        <span className="language-flag">
          <Image src={`/languages/${code}.svg`} width={24} height={24} alt="" />
        </span>
      )}
      <span className="language-code">{fullName ? info?.label ?? code : code.toUpperCase()}</span>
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
