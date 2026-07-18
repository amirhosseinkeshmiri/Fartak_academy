import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CartLoadError,
  classifyCart,
  computeUnavailableCourseIds,
  frontendUnavailableCourseIds,
  parseCartResponse,
} from "../lib/cartContract.ts";

const cart = [{ uuid: "cart-1", courses: [{ id: "course-1" }] }];

test("existing course UUIDs are not classified as unavailable", () => {
  assert.deepEqual(
    computeUnavailableCourseIds(
      ["1B336CB1-0A86-4711-81B8-5CFCFF74A0D3"],
      ["1b336cb1-0a86-4711-81b8-5cfcff74a0d3"],
    ),
    [],
  );
});

test("only UUIDs absent from the courses table are unavailable", () => {
  assert.deepEqual(
    computeUnavailableCourseIds(
      [
        "1b336cb1-0a86-4711-81b8-5cfcff74a0d3",
        "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      ],
      ["1b336cb1-0a86-4711-81b8-5cfcff74a0d3"],
    ),
    ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"],
  );
});

test("multiple existing course UUIDs keep the cart ready", () => {
  const ids = [
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
  ];
  assert.deepEqual(computeUnavailableCourseIds(ids, ids), []);
});

test("a ready response resets stale frontend unavailable state", () => {
  assert.deepEqual(
    frontendUnavailableCourseIds("ready", [
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
    ]),
    [],
  );
});

test("authenticated valid cart is ready", () => {
  const body = classifyCart(cart, [], "request-1");
  assert.equal(body.status, "ready");
  assert.deepEqual(parseCartResponse(200, body).res, cart);
});

test("truly empty cart is distinct from an error", () => {
  const body = classifyCart([], [], "request-2");
  assert.equal(body.status, "empty");
  assert.deepEqual(parseCartResponse(200, body).res, []);
});

test("missing course preserves available cart data", () => {
  const body = classifyCart(cart, ["missing-course"], "request-3");
  const parsed = parseCartResponse(409, body);
  assert.equal(parsed.status, "unavailable");
  assert.deepEqual(parsed.res, cart);
  assert.deepEqual(parsed.unavailableCourseIds, ["missing-course"]);
});

test("unauthenticated response becomes an authentication error", () => {
  assert.throws(
    () =>
      parseCartResponse(401, {
        success: false,
        status: "unauthenticated",
        requestId: "request-4",
      }),
    (error) =>
      error instanceof CartLoadError &&
      error.category === "authentication" &&
      error.requestId === "request-4",
  );
});

test("database error is never interpreted as an empty cart", () => {
  assert.throws(
    () =>
      parseCartResponse(500, {
        success: false,
        status: "error",
        requestId: "request-5",
      }),
    (error) =>
      error instanceof CartLoadError &&
      error.category === "server" &&
      error.requestId === "request-5",
  );
});

test("cart mutation responses cannot be mistaken for cart read responses", () => {
  assert.throws(
    () =>
      parseCartResponse(200, {
        success: true,
        status: "added",
        requestId: "request-6",
      }),
    (error) =>
      error instanceof CartLoadError &&
      error.category === "invalid_response" &&
      error.requestId === "request-6",
  );
});

test("cart mutations refresh state through the canonical read contract", () => {
  const removalClient = readFileSync(
    "data-layer/cart/removeCourseFromCart.ts",
    "utf8",
  );
  assert.match(removalClient, /const cartResult = await getCart\(\)/);
  assert.match(removalClient, /setCart\(cartResult\.res\)/);
});
