import assert from "node:assert/strict";
import test from "node:test";
import {
  CartLoadError,
  classifyCart,
  parseCartResponse,
} from "../lib/cartContract.ts";

const cart = [{ uuid: "cart-1", courses: [{ id: "course-1" }] }];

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
