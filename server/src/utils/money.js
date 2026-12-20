import {
  MONEY,
  PAYMENT_STATUS
} from "../config/constants.js";
import { normalizeCalendarDate } from "./dates.js";

export function validateMinorAmount(value, allowZero = false) {
  if (
    !Number.isSafeInteger(value) ||
    value < (allowZero ? 0 : 1) ||
    value > MONEY.MAX_AMOUNT
  ) {
    throw new RangeError("Invalid monetary amount");
  }

  return value;
}

export function toMinorUnits(value) {
  const normalized = String(value).trim();

  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) {
    throw new RangeError(
      "Amount must be a positive decimal with at most two decimal places"
    );
  }

  const [whole, fraction = ""] = normalized.split(".");

  const minorUnits =
    Number(whole) * MONEY.MINOR_UNITS +
    Number(fraction.padEnd(2, "0"));

  return validateMinorAmount(minorUnits, true);
}

export function fromMinorUnits(value) {
  return validateMinorAmount(value, true) / MONEY.MINOR_UNITS;
}

export function calculateFeeTotal(components) {
  if (!Array.isArray(components) || components.length === 0) {
    throw new TypeError("At least one fee component is required");
  }

  const total = components.reduce(
    (sum, component) =>
      sum + validateMinorAmount(component.amount),
    0
  );

  return validateMinorAmount(total);
}

export function calculateFeeBalance({
  total,
  paid = 0,
  dueDate,
  today = new Date()
}) {
  validateMinorAmount(total);
  validateMinorAmount(paid, true);

  if (paid > total) {
    throw new RangeError("Paid amount exceeds the fee total");
  }

  const outstanding = total - paid;

  const overdue =
    normalizeCalendarDate(dueDate).getTime() <
    normalizeCalendarDate(today).getTime();

  let status = PAYMENT_STATUS.PENDING;

  if (outstanding === 0) {
    status = PAYMENT_STATUS.PAID;
  } else if (overdue) {
    status = PAYMENT_STATUS.OVERDUE;
  } else if (paid > 0) {
    status = PAYMENT_STATUS.PARTIAL;
  }

  return {
    total,
    paid,
    outstanding,
    status,
    paymentPercentage: Math.round((paid / total) * 10000) / 100
  };
}
