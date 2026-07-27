import Link from "next/link";
import { cn } from "@/lib/utils";
import { getAdminStatusPresentation } from "@/lib/adminStatus";

export function AdminPage({
  children,
  className,
}: React.ComponentProps<"div">) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-6", className)}>
      {children}
    </div>
  );
}

type Breadcrumb = { label: string; href?: string };

export function AdminPageHeader({
  title,
  description,
  breadcrumbs,
  actions,
}: {
  title: string;
  description?: React.ReactNode;
  breadcrumbs?: readonly Breadcrumb[];
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="مسیر صفحه" className="mb-2">
            <ol className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              {breadcrumbs.map((item, index) => (
                <li key={`${item.label}-${index}`} className="flex items-center gap-2">
                  {index > 0 && <span aria-hidden="true">/</span>}
                  {item.href ? (
                    <Link
                      href={item.href}
                      className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    <span aria-current="page">{item.label}</span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {title}
        </h1>
        {description && (
          <div className="mt-2 max-w-3xl text-sm leading-7 text-muted-foreground">
            {description}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      )}
    </header>
  );
}

export function AdminCard({
  children,
  className,
  ...props
}: React.ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-xl border bg-background p-4 sm:p-5", className)}
      {...props}
    >
      {children}
    </section>
  );
}

export function AdminSection({
  title,
  description,
  actions,
  children,
  className,
  ...props
}: Omit<React.ComponentProps<"section">, "title"> & {
  title: string;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4", className)} {...props}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight">{title}</h2>
          {description && (
            <div className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">
              {description}
            </div>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children && children}
    </section>
  );
}

export function AdminStat({
  label,
  value,
  hint,
  className,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
}) {
  return (
    <AdminCard className={cn("min-w-0", className)}>
      <p className="text-sm font-medium text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tabular-nums">{value}</p>
      {hint && (
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
      )}
    </AdminCard>
  );
}

export function AdminActions({
  children,
  className,
  align = "start",
}: {
  children: React.ReactNode;
  className?: string;
  align?: "start" | "end";
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-2",
        align === "end" && "sm:justify-end",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function AdminFilterBar({
  children,
  summary,
  className,
}: {
  children: React.ReactNode;
  summary?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      aria-label="فیلترهای فهرست"
      className={cn(
        "flex flex-col gap-3 rounded-lg border bg-muted/20 p-3 sm:flex-row sm:items-center sm:justify-between",
        className,
      )}
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2">{children}</div>
      {summary && (
        <div className="shrink-0 text-sm text-muted-foreground">{summary}</div>
      )}
    </div>
  );
}

export function AdminField({
  label,
  htmlFor,
  required,
  description,
  error,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  description?: React.ReactNode;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const descriptionId = description ? `${htmlFor}-description` : undefined;
  const errorId = error ? `${htmlFor}-error` : undefined;
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
        {required ? (
          <span className="me-1 text-destructive" aria-hidden="true">
            *
          </span>
        ) : (
          <span className="me-1 text-xs font-normal text-muted-foreground">
            (اختیاری)
          </span>
        )}
      </label>
      {description && (
        <p id={descriptionId} className="text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      )}
      {children}
      {error && (
        <p id={errorId} className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function AdminTableContainer({
  children,
  className,
  label,
}: React.ComponentProps<"div"> & { label?: string }) {
  return (
    <div
      role="region"
      aria-label={label ?? "جدول اطلاعات"}
      tabIndex={0}
      className={cn(
        "max-w-full overflow-x-auto rounded-xl border bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring",
        "[&_table]:min-w-full [&_thead]:bg-muted/60 [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:py-3 [&_th]:text-start [&_th]:text-xs [&_th]:font-semibold [&_th]:text-muted-foreground",
        "[&_td]:px-3 [&_td]:py-3 [&_tbody_tr]:border-t [&_tbody_tr]:transition-colors [&_tbody_tr:hover]:bg-muted/30",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
      <p className="font-semibold">{title}</p>
      {description && (
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

const ALERT_STYLES = {
  success:
    "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
  error:
    "border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
  warning:
    "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
  info:
    "border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
} as const;

export function AdminAlert({
  tone = "info",
  children,
  className,
}: {
  tone?: keyof typeof ALERT_STYLES;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-lg border px-4 py-3 text-sm leading-6",
        ALERT_STYLES[tone],
        className,
      )}
    >
      {children}
    </div>
  );
}

const STATUS_STYLES = {
  neutral: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  success:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  warning:
    "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  danger: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  info: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
};

export function AdminStatusBadge({
  status,
  children,
}: {
  status: string;
  children?: React.ReactNode;
}) {
  const presentation = getAdminStatusPresentation(status);
  return (
    <span
      title={presentation.description}
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold",
        STATUS_STYLES[presentation.tone],
      )}
    >
      {children ?? presentation.label}
    </span>
  );
}
