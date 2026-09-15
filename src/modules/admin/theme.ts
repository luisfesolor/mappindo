export type AdminTheme = "dark" | "light";
export function adminTheme(value: unknown): AdminTheme | undefined {
  return value === "dark" || value === "light" ? value : undefined;
}
