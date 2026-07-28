type Props = { completed: number; total: number };

export function CourseProgressBar({ completed, total }: Props) {
  const pct = total === 0 ? 0 : Math.round((completed / total) * 100);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{completed} از {total} درس</span>
        <span>{pct}%</span>
      </div>
      <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
        <div
          role="progressbar"
          aria-label="پیشرفت دوره"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
