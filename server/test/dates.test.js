import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeCalendarDate,
  getCampusDate,
  addDays,
  addMonths,
  formatCalendarDate
} from "../src/utils/dates.js";

test("normalizes dates to UTC midnight", () => {
  assert.equal(
    normalizeCalendarDate("2026-06-15").toISOString(),
    "2026-06-15T00:00:00.000Z"
  );
});

test("rejects impossible calendar dates", () => {
  assert.throws(
    () => normalizeCalendarDate("2026-02-30"),
    RangeError
  );

  assert.throws(
    () => normalizeCalendarDate("2026-13-01"),
    RangeError
  );
});

test("supports leap years", () => {
  assert.equal(
    formatCalendarDate("2024-02-29"),
    "2024-02-29"
  );
});

test("converts an instant to the campus calendar date", () => {
  const campusDate = getCampusDate(
    new Date("2026-01-01T20:00:00.000Z"),
    "Asia/Kolkata"
  );

  assert.equal(
    campusDate.toISOString(),
    "2026-01-02T00:00:00.000Z"
  );
});

test("adds calendar days across year boundaries", () => {
  assert.equal(
    formatCalendarDate(addDays("2026-12-31", 1)),
    "2027-01-01"
  );
});

test("subtracts calendar months safely", () => {
  assert.equal(
    formatCalendarDate(addMonths("2026-03-31", -1)),
    "2026-02-28"
  );
});

test("preserves leap day when subtracting a month", () => {
  assert.equal(
    formatCalendarDate(addMonths("2024-03-31", -1)),
    "2024-02-29"
  );
});
