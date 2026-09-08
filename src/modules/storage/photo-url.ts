import { z } from "zod";
export const photoUrlInput = z
  .union([
    z.literal(""),
    z
      .url()
      .max(2000)
      .refine((value) => {
        const url = new URL(value);
        return url.protocol === "https:" && !url.username && !url.password;
      }, "Usa un enlace HTTPS público, sin credenciales."),
  ])
  .default("");
