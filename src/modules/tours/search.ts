import { categoryLabels } from "./categories";
import { weightedRating } from "@/modules/reviews/ranking";
type Category = keyof typeof categoryLabels;
export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}
const pluralForms: Record<string, string> = {
  cafes: "cafe",
  cafeterias: "cafeteria",
  tintos: "tinto",
  desayunos: "desayuno",
  cervezas: "cerveza",
  birras: "birra",
  cervecerias: "cerveceria",
  pubs: "pub",
  bares: "bar",
  fiestas: "fiesta",
  cocteles: "coctel",
  restaurantes: "restaurante",
  comidas: "comida",
  sabores: "sabor",
  mercados: "mercado",
  museos: "museo",
  historias: "historia",
  montanas: "montana",
  caminatas: "caminata",
  parques: "parque",
  miradores: "mirador",
  galerias: "galeria",
  talleres: "taller",
  planes: "plan",
  historicos: "historico",
  historicas: "historica",
};
const tokens = (s: string) =>
  normalizeSearch(s)
    .split(" ")
    .filter(Boolean)
    .map((t) => pluralForms[t] ?? t);
type Intent = { terms: string[]; categories: Category[]; related: Category[] };
// Separate beer from nightlife so a night walk does not outrank an explicit beer plan.
export const searchIntents: Record<string, Intent> = {
  coffee: {
    terms: ["cafe", "coffee", "cafeteria", "tinto", "desayuno", "brunch"],
    categories: ["coffee"],
    related: ["food"],
  },
  beer: {
    terms: ["cerveza", "birra", "cerveceria", "brewery", "pub", "bar"],
    categories: [],
    related: ["nightlife"],
  },
  night: {
    terms: [
      "fiesta",
      "rumba",
      "noche",
      "nocturno",
      "nocturna",
      "bar",
      "pub",
      "coctel",
      "discoteca",
      "baile",
    ],
    categories: ["nightlife"],
    related: [],
  },
  food: {
    terms: [
      "comida",
      "comer",
      "restaurante",
      "cocina",
      "sabor",
      "gastronomia",
      "mercado",
      "degustacion",
    ],
    categories: ["food"],
    related: ["coffee"],
  },
  culture: {
    terms: [
      "historia",
      "historico",
      "historica",
      "museo",
      "patrimonio",
      "cultura",
      "arquitectura",
      "colonial",
    ],
    categories: ["culture"],
    related: ["art"],
  },
  art: {
    terms: [
      "arte",
      "galeria",
      "pintura",
      "creatividad",
      "artesania",
      "taller",
      "grafiti",
      "graffiti",
    ],
    categories: ["art"],
    related: ["culture"],
  },
  nature: {
    terms: [
      "naturaleza",
      "montana",
      "senderismo",
      "caminar",
      "caminata",
      "parque",
      "mirador",
      "bosque",
      "sendero",
    ],
    categories: ["nature"],
    related: [],
  },
};
export type SearchPlan = {
  id: string;
  name: string;
  description: string;
  area: string;
  city: string;
  categoryId: string;
  priceCop: number;
  publishedAt: Date | null;
  reputation?: { average: number | null; count: number; globalAverage: number };
};
export type SearchMatch = { score: number; related: boolean };
const containsWords = (haystack: string[], needles: string[]) =>
  needles.length > 0 && needles.every((t) => haystack.includes(t));
export function rankPlan(plan: SearchPlan, query: string): SearchMatch {
  const words = tokens(query);
  if (!words.length) return { score: 0, related: false };
  const title = tokens(plan.name),
    body = tokens(`${plan.description} ${plan.area} ${plan.city}`);
  const category = tokens(categoryLabels[plan.categoryId as Category] ?? "");
  const intents = Object.values(searchIntents).filter((i) =>
    i.terms.some((t) => words.includes(t)),
  );
  const unknown = words.filter(
    (t) =>
      ![
        "de",
        "del",
        "la",
        "el",
        "en",
        "por",
        "con",
        "y",
        "un",
        "una",
        "plan",
      ].includes(t) && !intents.some((i) => i.terms.includes(t)),
  );
  if (unknown.some((t) => ![...title, ...body, ...category].includes(t)))
    return { score: 0, related: false };
  if (containsWords(title, words))
    return {
      score: normalizeSearch(plan.name) === normalizeSearch(query) ? 700 : 600,
      related: false,
    };
  if (
    (containsWords(category, words) && !intents.includes(searchIntents.beer)) ||
    intents.some((i) => i.categories.includes(plan.categoryId as Category))
  )
    return { score: 500, related: false };
  if (intents.some((i) => i.terms.some((t) => title.includes(t))))
    return { score: 400, related: false };
  if (containsWords(body, words)) return { score: 300, related: false };
  if (intents.some((i) => i.terms.some((t) => body.includes(t))))
    return { score: 250, related: false };
  if (intents.some((i) => i.related.includes(plan.categoryId as Category)))
    return { score: 100, related: true };
  return { score: 0, related: false };
}
export function rankPlans<T extends SearchPlan>(
  plans: T[],
  query: string,
  sort: "relevance" | "price" | "recent" | "rated" = "relevance",
) {
  return plans
    .map((plan) => ({ plan, ...rankPlan(plan, query) }))
    .filter((m) => !normalizeSearch(query) || m.score > 0)
    .sort(
      (a, b) =>
        (sort === "relevance" ? b.score - a.score : 0) ||
        (sort === "rated"
          ? planReputationScore(b.plan) - planReputationScore(a.plan)
          : 0) ||
        (sort === "price"
          ? a.plan.priceCop - b.plan.priceCop
          : (b.plan.publishedAt?.getTime() ?? 0) -
            (a.plan.publishedAt?.getTime() ?? 0)) ||
        a.plan.id.localeCompare(b.plan.id),
    );
}

// MVP: at least 3 visible reviews per plan; shrink the average toward the
// global visible average with a 3-review prior. Insufficient signal gets no
// score, so those plans fall back to publishedAt DESC (then stable ID).
export function planReputationScore(plan: SearchPlan) {
  const reputation = plan.reputation;
  return reputation && reputation.count >= 3
    ? (weightedRating(reputation, reputation.globalAverage) ?? 0)
    : 0;
}
