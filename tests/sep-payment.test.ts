import assert from "node:assert/strict";
import test from "node:test";
import { SendPayment } from "../data-layer/payment/SendPayment.ts";
import {
  createSepTokenPayload,
  createSepVerificationPayload,
  isSuccessfulSepVerification,
  requestSepToken,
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

const tokenPayload = createSepTokenPayload({
  terminalId: "mock-terminal",
  amountRials: 150_000,
  resNumber: "cart-uuid",
  callbackUrl: PRODUCTION_CALLBACK,
  cellNumber: "09120000000",
});

test("checkout navigates to SEP after a mocked token response", async (t) => {
  const location = { href: "/dashboard/cart" };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location },
  });
  t.after(() => Reflect.deleteProperty(globalThis, "window"));

  const mockFetch: typeof fetch = async (url, options) => {
    assert.equal(options?.method, "POST");
    if (url === SEP_TOKEN_URL) {
      assert.deepEqual(JSON.parse(String(options?.body)), tokenPayload);
      return Response.json({ token: "mock+token" });
    }

    assert.equal(url, "/api/payment");
    assert.deepEqual(JSON.parse(String(options?.body)), {
      resNumber: "cart-uuid",
      discountCode: "SAVE",
      withTax: true,
    });
    const result = await requestSepToken(tokenPayload);
    assert.equal(result.ok, true);
    return Response.json({ redirectUrl: result.redirectUrl });
  };
  const fetchMock = t.mock.method(globalThis, "fetch", mockFetch);

  assert.deepEqual(await SendPayment("cart-uuid", "SAVE", true), { ok: true });
  const redirect = new URL(location.href);
  assert.equal(redirect.origin + redirect.pathname, SEP_SEND_TOKEN_URL);
  assert.equal(redirect.searchParams.get("token"), "mock+token");
  assert.equal(fetchMock.mock.callCount(), 2);
});

test("checkout shows a Persian error for non-success and invalid responses without retrying", async (t) => {
  const location = { href: "/dashboard/cart" };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location },
  });
  t.after(() => Reflect.deleteProperty(globalThis, "window"));

  const fetchMock = t.mock.method(globalThis, "fetch");
  const responses = [
    new Response("<!DOCTYPE html><title>Bad Gateway</title>", {
      status: 502,
      headers: { "Content-Type": "text/html" },
    }),
    new Response(null, { status: 204 }),
    new Response("{", { headers: { "Content-Type": "application/json" } }),
    Response.json({ redirectUrl: SEP_SEND_TOKEN_URL }, { status: 502 }),
  ];

  for (const response of responses) {
    fetchMock.mock.mockImplementation(async () => response);
    assert.deepEqual(await SendPayment("cart-uuid"), {
      ok: false,
      error: "باز کردن درگاه پرداخت ممکن نشد. لطفاً بعداً دوباره تلاش کنید.",
    });
    assert.equal(location.href, "/dashboard/cart");
  }
  assert.equal(fetchMock.mock.callCount(), responses.length);
});

test("SEP HTTP errors and malformed bodies produce safe diagnostics", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ token: "ignored", errorDesc: "provider detail" }, { status: 502 }),
  );
  assert.deepEqual(await requestSepToken(tokenPayload), {
    ok: false,
    reason: "http",
    upstreamStatus: 502,
  });

  fetchMock.mock.mockImplementation(async () => new Response("<!DOCTYPE html>"));
  assert.deepEqual(await requestSepToken(tokenPayload), {
    ok: false,
    reason: "invalid_json",
    upstreamStatus: 200,
  });
  assert.equal(fetchMock.mock.callCount(), 2);
});
