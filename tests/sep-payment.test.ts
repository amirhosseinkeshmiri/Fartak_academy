import assert from "node:assert/strict";
import test from "node:test";
import {
  createSepTokenPayload,
  createSepVerificationPayload,
  isSuccessfulSepVerification,
  resolveSepCallbackUrl,
  SEP_CALLBACK_PATH,
  SEP_SEND_TOKEN_URL,
  SEP_TOKEN_URL,
  SEP_VERIFY_URL,
} from "../lib/sepPayment.ts";

const PRODUCTION_CALLBACK = "https://academy.fartaksfp.com/api/receipt";

test("SEP endpoints preserve the last known working contract", () => {
  assert.equal(SEP_TOKEN_URL, "https://sep.shaparak.ir/onlinepg/onlinepg");
  assert.equal(
    SEP_SEND_TOKEN_URL,
    "https://sep.shaparak.ir/OnlinePG/SendToken",
  );
  assert.equal(
    SEP_VERIFY_URL,
    "https://sep.shaparak.ir/verifyTxnRandomSessionkey/ipg/VerifyTransaction",
  );
});

test("token payload preserves field names, units, and callback data", () => {
  assert.deepEqual(
    createSepTokenPayload({
      terminalId: "terminal",
      amountRials: 15_000_000,
      resNumber: "cart-uuid",
      callbackUrl: "https://academy.example/api/receipt",
      cellNumber: "09120000000",
    }),
    {
      action: "token",
      TerminalId: "terminal",
      Amount: 15_000_000,
      ResNum: "cart-uuid",
      RedirectUrl: "https://academy.example/api/receipt",
      CellNumber: "09120000000",
    },
  );
});

test("explicit production SEP callback resolves to the receipt route", () => {
  assert.equal(SEP_CALLBACK_PATH, "/api/receipt");
  assert.deepEqual(resolveSepCallbackUrl(PRODUCTION_CALLBACK, "production"), {
    ok: true,
    url: PRODUCTION_CALLBACK,
  });
});

test("missing and malformed SEP callback values are rejected", () => {
  assert.deepEqual(resolveSepCallbackUrl(undefined, "production"), {
    ok: false,
    reason: "missing",
  });
  assert.deepEqual(resolveSepCallbackUrl("not-a-url", "production"), {
    ok: false,
    reason: "malformed",
  });
});

test("production SEP callback requires HTTPS and the trusted host", () => {
  assert.deepEqual(
    resolveSepCallbackUrl(
      "http://academy.fartaksfp.com/api/receipt",
      "production",
    ),
    { ok: false, reason: "insecure_production_url" },
  );
  assert.deepEqual(
    resolveSepCallbackUrl("https://example.com/api/receipt", "production"),
    { ok: false, reason: "untrusted_production_host" },
  );
});

test("SEP callback rejects alternate paths, trailing slashes, and query data", () => {
  for (const value of [
    "https://academy.fartaksfp.com/api/receipt/",
    "https://academy.fartaksfp.com/api/payment",
    "https://academy.fartaksfp.com/api/receipt?source=sep",
  ]) {
    assert.deepEqual(resolveSepCallbackUrl(value, "production"), {
      ok: false,
      reason: "invalid_path",
    });
  }
});

test("verification payload and ResultCode contract are unchanged", () => {
  assert.deepEqual(createSepVerificationPayload("reference", "terminal"), {
    RefNum: "reference",
    TerminalNumber: "terminal",
  });
  assert.equal(isSuccessfulSepVerification({ ResultCode: 0 }), true);
  assert.equal(isSuccessfulSepVerification({ ResultCode: "0" }), false);
  assert.equal(isSuccessfulSepVerification({ ResultCode: -1 }), false);
  assert.equal(isSuccessfulSepVerification(null), false);
});
