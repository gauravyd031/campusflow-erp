export function campusToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: import.meta.env.VITE_CAMPUS_TIMEZONE || "Asia/Kolkata",
    year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftMonth(value, amount) {
  const date = new Date(`${value.slice(0, 7)}-01T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

export function calendarMonth(value) {
  const from = `${value}-01`;
  const next = new Date(`${shiftMonth(value, 1)}-01T00:00:00Z`);
  next.setUTCDate(0);
  const start = new Date(`${from}T00:00:00Z`).getUTCDay();
  const days = Array.from({ length: next.getUTCDate() }, (_, index) => `${value}-${String(index + 1).padStart(2, "0")}`);
  return { from, to: days.at(-1), start, days };
}
