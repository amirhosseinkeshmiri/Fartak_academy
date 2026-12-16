export type AdminStatusTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "info";

export type AdminStatusPresentation = {
  label: string;
  tone: AdminStatusTone;
  description?: string;
};

const ADMIN_STATUS_PRESENTATIONS: Record<string, AdminStatusPresentation> = {
  draft: { label: "پیش‌نویس", tone: "warning" },
  scheduled: { label: "برنامه‌ریزی‌شده", tone: "info" },
  rescheduled: { label: "زمان تغییر کرده", tone: "warning" },
  published: { label: "منتشرشده", tone: "success" },
  archived: { label: "بایگانی‌شده", tone: "neutral" },
  active: { label: "فعال", tone: "success" },
  inactive: { label: "غیرفعال", tone: "neutral" },
  soon: { label: "به‌زودی", tone: "info" },
  pending: { label: "در انتظار", tone: "warning" },
  approved: { label: "تأییدشده", tone: "success" },
  rejected: { label: "ردشده", tone: "danger" },
  completed: { label: "تکمیل‌شده", tone: "info" },
  paid: { label: "پرداخت‌شده", tone: "success" },
  failed: { label: "ناموفق", tone: "danger" },
  cancelled: { label: "لغوشده", tone: "neutral" },
  graded: { label: "ارزیابی‌شده", tone: "success" },
  ungraded: { label: "ارزیابی‌نشده", tone: "warning" },
  "role-admin": { label: "مدیر", tone: "danger" },
  "role-teacher": { label: "استاد", tone: "info" },
  "role-mentor": { label: "منتور", tone: "info" },
  "role-user": { label: "کاربر", tone: "neutral" },
};

export function getAdminStatusPresentation(
  status: string,
): AdminStatusPresentation {
  return (
    ADMIN_STATUS_PRESENTATIONS[status] ?? {
      label: status,
      tone: "neutral",
    }
  );
}
