const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "long",
  day: "numeric",
});

const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
  timeZone: "Asia/Tehran",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const inputFormatter = new Intl.DateTimeFormat("en-CA-u-ca-gregory-nu-latn", {
  timeZone: "Asia/Tehran",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function formatScheduleDateTime(
  startsAt: string,
  endsAt?: string,
): string {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return "زمان نامعتبر";
  const end = endsAt ? new Date(endsAt) : null;
  return `${dateFormatter.format(start)}، ${timeFormatter.format(start)}${
    end && !Number.isNaN(end.getTime())
      ? ` تا ${timeFormatter.format(end)}`
      : ""
  }`;
}

export function scheduleIsoToTehranLocalInput(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const parts = Object.fromEntries(
    inputFormatter
      .formatToParts(date)
      .filter((part) => part.type !== "literal")
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
