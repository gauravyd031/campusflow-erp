const calendarDatePattern = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeCalendarDate(value) {
  if (value === null || value === undefined || value === "") {
    throw new RangeError("A calendar date is required");
  }

  if (typeof value === "string" && calendarDatePattern.test(value)) {
    const date = new Date(`${value}T00:00:00.000Z`);

    if (
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    ) {
      throw new RangeError("Invalid calendar date");
    }

    return date;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid date");
  }

  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    )
  );
}

export function getCampusDate(
  value = new Date(),
  timeZone = "Asia/Kolkata"
) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new RangeError("Invalid date");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map(({ type, value: partValue }) => [type, partValue])
  );

  return normalizeCalendarDate(
    `${values.year}-${values.month}-${values.day}`
  );
}

export function addDays(value, days) {
  if (!Number.isInteger(days)) {
    throw new TypeError("Days must be an integer");
  }

  const date = normalizeCalendarDate(value);

  date.setUTCDate(date.getUTCDate() + days);

  return date;
}

export function addMonths(value, months) {
  if (!Number.isInteger(months)) {
    throw new TypeError("Months must be an integer");
  }

  const date = normalizeCalendarDate(value);

  const originalDay = date.getUTCDate();

  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + months);

  const lastDay = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + 1,
      0
    )
  ).getUTCDate();

  date.setUTCDate(Math.min(originalDay, lastDay));

  return date;
}

export function formatCalendarDate(value) {
  return normalizeCalendarDate(value).toISOString().slice(0, 10);
}
