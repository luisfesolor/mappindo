import styles from "@/app/admin/admin.module.css";
export function AdminAlert({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning" | "critical" | "success";
  children: React.ReactNode;
}) {
  return (
    <div
      className={styles.alert}
      data-tone={tone}
      role={tone === "critical" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
