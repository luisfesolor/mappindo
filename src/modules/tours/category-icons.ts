import { Coffee, Landmark, Mountain, Palette, PartyPopper, Utensils } from "lucide-react";
import type { categoryIds } from "./categories";

export const categoryIcons: Record<(typeof categoryIds)[number], typeof Landmark> = {
  culture: Landmark,
  food: Utensils,
  nightlife: PartyPopper,
  nature: Mountain,
  art: Palette,
  coffee: Coffee,
};
