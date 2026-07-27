export const ADMIN_ROLE_LABELS: Record<string, string> = {
  admin: "مدیر",
  teacher: "استاد",
  mentor: "منتور",
  user: "کاربر",
};

export function adminRoleLabel(role: string): string {
  return ADMIN_ROLE_LABELS[role] ?? role;
}

export function canUseLegacyAdminToggle(role: string): boolean {
  return role === "user" || role === "admin";
}
