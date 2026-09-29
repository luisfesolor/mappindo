"use client";
import { createContext, useContext, useState } from "react";
import { Moon, Sun } from "lucide-react";
import type { AdminTheme as Theme } from "@/modules/admin/theme";
import styles from "@/app/admin/admin.module.css";
const ThemeContext = createContext<{ theme?: Theme; toggle: () => void }>({
  toggle: () => {},
});
export function AdminTheme({
  initial,
  children,
}: {
  initial?: Theme;
  children: React.ReactNode;
}) {
  const [theme, setTheme] = useState(initial);
  function toggle() {
    const current =
      theme ??
      (window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light");
    const next = current === "dark" ? "light" : "dark";
    document.cookie = `mappindo-admin-theme=${next}; Path=/admin; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    setTheme(next);
  }
  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      <div className={styles.shell} data-admin-shell data-admin-theme={theme}>
        {children}
      </div>
    </ThemeContext.Provider>
  );
}
export function AdminThemeToggle() {
  const { theme, toggle } = useContext(ThemeContext);
  return (
    <button
      className={styles.themeControl}
      aria-label="Cambiar tema del Admin"
      onClick={toggle}
    >
      {theme === "dark" ? (
        <Moon size={18} aria-hidden="true" />
      ) : (
        <Sun size={18} aria-hidden="true" />
      )}
      Tema {theme ? (theme === "dark" ? "oscuro" : "claro") : "del sistema"}
    </button>
  );
}
