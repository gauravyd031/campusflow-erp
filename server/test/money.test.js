import test from "node:test";
import assert from "node:assert/strict";

import {
  toMinorUnits,
  fromMinorUnits,
  calculateFeeTotal,
  calculateFeeBalance
} from "../src/utils/money.js";

test("converts decimal amounts to integer minor units", () => {
  assert.equal(toMinorUnits(1500), 150000);
  assert.equal(toMinorUnits("1500.50"), 150050);
  assert.equal(toMinorUnits("0.01"), 1);
  assert.equal(toMinorUnits("9.9"), 990);
  assert.equal(toMinorUnits("0"), 0);
});

test("converts minor units to display amounts", () => {
  assert.equal(fromMinorUnits(150050), 1500.5);
  assert.equal(fromMinorUnits(1), 0.01);
});

test("rejects invalid payment precision", () => {
  assert.throws(() => toMinorUnits("10.999"), RangeError);
  assert.throws(() => toMinorUnits("-10"), RangeError);
  assert.throws(() => toMinorUnits("invalid"), RangeError);
  assert.throws(() => fromMinorUnits(1.5), RangeError);
});

test("calculates a fee structure total", () => {
  const total = calculateFeeTotal([
    { label: "Tuition", amount: 5000000 },
    { label: "Library", amount: 150000 },
    { label: "Examination", amount: 250000 }
  ]);

  assert.equal(total, 5400000);
});

test("calculates full payment status", () => {
  const balance = calculateFeeBalance({
    total: 500000,
    paid: 500000,
    dueDate: "2026-01-01",
    today: "2026-02-01"
  });

  assert.equal(balance.status, "paid");
  assert.equal(balance.outstanding, 0);
  assert.equal(balance.paymentPercentage, 100);
});

test("calculates partial payment status", () => {
  const balance = calculateFeeBalance({
    total: 500000,
    paid: 200000,
    dueDate: "2026-03-01",
    today: "2026-02-01"
  });

  assert.equal(balance.status, "partial");
  assert.equal(balance.outstanding, 300000);
  assert.equal(balance.paymentPercentage, 40);
});

test("calculates overdue partial balances", () => {
  const balance = calculateFeeBalance({
    total: 500000,
    paid: 200000,
    dueDate: "2026-01-01",
    today: "2026-02-01"
  });

  assert.equal(balance.status, "overdue");
  assert.equal(balance.outstanding, 300000);
});

test("keeps unpaid fees pending through the due date", () => {
  const balance = calculateFeeBalance({
    total: 500000,
    paid: 0,
    dueDate: "2026-02-01",
    today: "2026-02-01"
  });

  assert.equal(balance.status, "pending");
});

test("rejects overpayments", () => {
  assert.throws(
    () =>
      calculateFeeBalance({
        total: 10000,
        paid: 10001,
        dueDate: "2026-03-01",
        today: "2026-02-01"
      }),
    RangeError
  );
});
