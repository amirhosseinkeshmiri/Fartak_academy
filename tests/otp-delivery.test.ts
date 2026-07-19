import assert from "node:assert/strict";
import test from "node:test";
import {
  deliverOtp,
  isValidOtpPhone,
  MELIPAYAMAK_OTP_ENDPOINT,
} from "../lib/otpDelivery.ts";

const VALID_PHONE = "09123456789";

test("valid phone saves the provider OTP and reports success", async () => {
  let providerCalls = 0;
  const saved: Array<{ phone: string; otpCode: string }> = [];

  const result = await deliverOtp({
    phone: VALID_PHONE,
    providerToken: "provider-token",
    fetchProvider: async () => {
      providerCalls += 1;
      return Response.json({ code: "123456" });
    },
    saveOtp: async (phone, otpCode) => {
      saved.push({ phone, otpCode });
    },
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(providerCalls, 1);
  assert.deepEqual(saved, [{ phone: VALID_PHONE, otpCode: "123456" }]);
});

test("provider request exactly matches the V72 contract", async () => {
  const providerToken = "test/provider token";
  let requestUrl = "";
  let requestInit: RequestInit | undefined;

  const result = await deliverOtp({
    phone: VALID_PHONE,
    providerToken,
    fetchProvider: async (input, init) => {
      requestUrl = String(input);
      requestInit = init;
      return Response.json({ code: "123456" });
    },
    saveOtp: async () => {},
  });

  assert.deepEqual(result, { ok: true });
  assert.equal(
    requestUrl,
    `${MELIPAYAMAK_OTP_ENDPOINT}/${encodeURIComponent(providerToken)}`,
  );
  assert.equal(requestInit?.method, "POST");
  assert.deepEqual(requestInit?.headers, {
    "Content-Type": "application/json",
  });
  assert.equal(requestInit?.body, JSON.stringify({ to: VALID_PHONE }));
});

test("invalid phone is rejected before provider or database calls", async () => {
  assert.equal(isValidOtpPhone(VALID_PHONE), true);
  assert.equal(isValidOtpPhone("+989123456789"), false);
  assert.equal(isValidOtpPhone("0912345678"), false);

  let providerCalled = false;
  let databaseCalled = false;
  const result = await deliverOtp({
    phone: "invalid",
    providerToken: "provider-token",
    fetchProvider: async () => {
      providerCalled = true;
      return Response.json({ code: "123456" });
    },
    saveOtp: async () => {
      databaseCalled = true;
    },
  });

  assert.deepEqual(result, { ok: false, reason: "invalid_phone" });
  assert.equal(providerCalled, false);
  assert.equal(databaseCalled, false);
});

test("provider failure is graceful and does not save an OTP", async () => {
  let databaseCalled = false;
  const result = await deliverOtp({
    phone: VALID_PHONE,
    providerToken: "provider-token",
    fetchProvider: async () =>
      Response.json({ error: "provider failure" }, { status: 503 }),
    saveOtp: async () => {
      databaseCalled = true;
    },
  });

  assert.deepEqual(result, { ok: false, reason: "provider_failure" });
  assert.equal(databaseCalled, false);
});

test("malformed provider response does not save an OTP", async () => {
  let databaseCalled = false;
  const result = await deliverOtp({
    phone: VALID_PHONE,
    providerToken: "provider-token",
    fetchProvider: async () => Response.json({ success: true }),
    saveOtp: async () => {
      databaseCalled = true;
    },
  });

  assert.deepEqual(result, { ok: false, reason: "provider_failure" });
  assert.equal(databaseCalled, false);
});

test("database failures propagate and are never reported as success", async () => {
  const databaseError = new Error("database unavailable");

  await assert.rejects(
    deliverOtp({
      phone: VALID_PHONE,
      providerToken: "provider-token",
      fetchProvider: async () => Response.json({ code: "123456" }),
      saveOtp: async () => {
        throw databaseError;
      },
    }),
    databaseError,
  );
});

test("missing provider token is explicit and makes no external calls", async () => {
  let providerCalled = false;
  let databaseCalled = false;
  const result = await deliverOtp({
    phone: VALID_PHONE,
    providerToken: undefined,
    fetchProvider: async () => {
      providerCalled = true;
      return Response.json({ code: "123456" });
    },
    saveOtp: async () => {
      databaseCalled = true;
    },
  });

  assert.deepEqual(result, {
    ok: false,
    reason: "missing_configuration",
  });
  assert.equal(providerCalled, false);
  assert.equal(databaseCalled, false);
});
