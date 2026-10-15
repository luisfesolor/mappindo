import { z } from "zod";
export const languages = ["es", "en", "pt", "fr", "de", "it"] as const;
export const providerInput = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    city: z.string().trim().min(2).max(100),
    bio: z.string().trim().max(2000).default(""),
    type: z.enum(["LOCAL_HOST", "PROFESSIONAL_GUIDE"]),
    languages: z.array(z.enum(languages)).min(1).max(6),
  })
  .strict();
export const providerEditInput = providerInput.partial({ displayName: true });
