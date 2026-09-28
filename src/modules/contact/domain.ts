import { z } from "zod";

export const contactReasons = [
  ["GENERAL", "Consulta general"],
  ["SUPPORT", "Soporte"],
  ["PRIVACY_PQR", "Privacidad / PQR"],
] as const;

export const contactInput = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  reason: z.enum(["GENERAL", "SUPPORT", "PRIVACY_PQR"]),
  message: z.string().trim().min(10).max(4000),
}).strict();
