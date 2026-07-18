import assert from "node:assert/strict";
import test from "node:test";
import {
  createSepTokenPayload,
  createSepVerificationPayload,
  isSuccessfulSepVerification,
  SEP_SEND_TOKEN_URL,
  SEP_TOKEN_URL,
  SEP_VERIFY_URL,
} from "../lib/sepPayment.ts";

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
