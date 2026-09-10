export function StaffBadge({ roles }: { roles: { role: string }[] }) {
  return roles.some(({ role }) => role === "ADMIN") ? (
    <span className="staff-badge">Staff Mappindo</span>
  ) : null;
}
