
const TIME_ZONE = "America/Tijuana";

export function getTijuanaDateString(value: string | Date): string {
  // Date-only strings should remain unchanged.
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }

  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid date received: ${value}`);
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value])
  );

  return `${values.year}-${values.month}-${values.day}`;
}

export function tijuanaDateToUTC(
  dateValue: string | Date,
  time: string
): Date {
  const date = getTijuanaDateString(dateValue);

  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute, second = 0] = time.split(":").map(Number);

  const targetTime = Date.UTC(
    year,
    month - 1,
    day,
    hour,
    minute,
    second
  );

  let result = new Date(targetTime);

  for (let i = 0; i < 3; i++) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(result);

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value])
    );

    const representedTime = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
      Number(values.second)
    );

    result = new Date(
      result.getTime() + targetTime - representedTime
    );
  }

  return result;
}
