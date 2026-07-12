const ROLES: Record<string, { label: string; className: string }> = {
  user:    { label: "دانشجو",  className: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300" },
  teacher: { label: "استاد",   className: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300" },
  mentor:  { label: "منتور",   className: "bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-300" },
  admin:   { label: "ادمین",   className: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300" },
};

export function RoleBadge({ role }: { role: string }) {
  const cfg = ROLES[role] ?? { label: role, className: "bg-muted text-muted-foreground" };
  return (
    <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}
