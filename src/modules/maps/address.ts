const streetNames: Record<string, string> = {
  calle: "Calle",
  cl: "Calle",
  carrera: "Carrera",
  cra: "Carrera",
  cr: "Carrera",
  kr: "Carrera",
  diagonal: "Diagonal",
  dg: "Diagonal",
  transversal: "Transversal",
  tv: "Transversal",
  trv: "Transversal",
  avenida: "Avenida",
  av: "Avenida",
};
const prefix =
  /^(avenida|transversal|diagonal|carrera|calle|trv|cra|av|cl|cr|kr|dg|tv)\.?(?=\s|\d)/i;
const streetNumber =
  "\\d+[a-z]?(?:\\s+bis(?:\\s+[a-z])?)?(?:\\s+(?:sur|norte|este|oeste))*";
const door =
  "\\d+[a-z]?(?:\\s+bis(?:\\s+[a-z])?)?(?:\\s+(?:sur|norte|este|oeste))*-\\d+[a-z]?(?:\\s+(?:sur|norte|este|oeste))*";
const numberedAddress = new RegExp(
  `^((?:Avenida (?:Carrera|Calle)|Calle|Carrera|Diagonal|Transversal|Avenida) ${streetNumber}) (?:# )?(${door})(?=,|$)`,
  "i",
);

/** Expand only recognized street tokens. Digits, letters and orientation remain supplied by the author. */
export function normalizeAddressQuery(value: string) {
  let normalized = value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*[-–—]\s*/g, "-")
    .replace(/\s*#\s*/g, " # ");
  const match = prefix.exec(normalized);
  if (!match) return normalized;
  let remainder = normalized.slice(match[0].length).trimStart();
  let street = streetNames[match[1].toLowerCase()];
  if (street === "Avenida") {
    const combined = prefix.exec(remainder);
    if (
      combined &&
      ["Calle", "Carrera"].includes(streetNames[combined[1].toLowerCase()])
    ) {
      street += " " + streetNames[combined[1].toLowerCase()];
      remainder = remainder.slice(combined[0].length).trimStart();
    }
  }
  normalized = `${street} ${remainder}`
    .replace(/(\d[a-z]?)bis\b/gi, "$1 bis")
    .replace(/(\d)\s+([a-z])(?=\s|#|-|,|$)/gi, "$1$2");
  return normalized.replace(numberedAddress, "$1 # $2");
}

export function addressKey(value: string) {
  return normalizeAddressQuery(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(?:[a-z]\.){2,}/g, (acronym) => acronym.replaceAll(".", ""))
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export const firstAddressPart = (value: string) =>
  normalizeAddressQuery(value.split(",")[0]);
export const isNumberedAddress = (value: string) =>
  numberedAddress.test(firstAddressPart(value));
