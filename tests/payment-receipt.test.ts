import assert from "node:assert/strict";
import test from "node:test";
import {
  createPaymentReceiptCookie,
  parsePaymentAmount,
} from "../lib/paymentReceipt.ts";

test("accepts a positive integer amount in rials", () => {
  assert.equal(parsePaymentAmount("15000000"), 15_000_000);
  assert.equal(parsePaymentAmount(15_000_000), 15_000_000);
});

test("rejects missing, fractional, negative, zero, and unsafe amounts", () => {
  assert.equal(parsePaymentAmount(undefined), null);
  assert.equal(parsePaymentAmount("1.5"), null);
  assert.equal(parsePaymentAmount("-1"), null);
  assert.equal(parsePaymentAmount("0"), null);
  assert.equal(parsePaymentAmount(String(Number.MAX_SAFE_INTEGER + 1)), null);
});

test("success is emitted only from the trusted finalization outcome", () => {
  const receipt = createPaymentReceiptCookie({
    success: false,
    callbackState: "OK",
    resNum: "cart-id",
    amount: "15000000",
  });

  assert.deepEqual(receipt, {
    version: 2,
    outcome: "failed",
    State: "Failed",
    ResNum: "cart-id",
    Amount: 15_000_000,
  });
});

test("confirmed and duplicate-completed payments emit a success receipt", () => {
  const receipt = createPaymentReceiptCookie({
    success: true,
    callbackState: "OK",
    resNum: "cart-id",
    amount: "15000000",
  });

  assert.deepEqual(receipt, {
    version: 2,
    outcome: "success",
    State: "OK",
    ResNum: "cart-id",
    Amount: 15_000_000,
  });
});

test("unknown gateway states are not reflected into the browser", () => {
  const receipt = createPaymentReceiptCookie({
    success: false,
    callbackState: "<unexpected>",
  });

  assert.equal(receipt.State, "Failed");
  assert.equal(receipt.outcome, "failed");
});
