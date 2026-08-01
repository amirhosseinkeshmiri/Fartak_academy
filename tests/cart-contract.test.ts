import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  blockingUnavailableCourseIds,
  CartLoadError,
  classifyCart,
  computeUnavailableCourseIds,
  frontendUnavailableCourseIds,
  normalizeCourseIds,
  parseCartResponse,
} from "../lib/cartContract.ts";
import { decideCoursePurchaseAvailability } from "../lib/coursePurchaseAvailability.ts";

const VALID_ID = "1b336cb1-0a86-4711-81b8-5cfcff74a0d3";
const DELETED_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";
const cart = [{ uuid: "cart-1", courses: [{ id: VALID_ID }] }];

test("public catalogue purchase requires an active listed course", () => {
  assert.deepEqual(
    decideCoursePurchaseAvailability(
      {
        commerceRowFound: true,
        status: "active",
        isListed: true,
        trustedTavanaLink: false,
      },
      "public_catalog",
    ),
    { available: true, reason: "available" },
  );
  assert.equal(
    decideCoursePurchaseAvailability(
      {
        commerceRowFound: true,
        status: "active",
        isListed: false,
        trustedTavanaLink: false,
      },
      "public_catalog",
    ).available,
    false,
  );
});

test("dedicated Tavana purchase allows only active trusted linkage", () => {
  const base = {
    commerceRowFound: true,
    status: "active",
    isListed: false,
    trustedTavanaLink: true,
  };
  assert.equal(
    decideCoursePurchaseAvailability(base, "tavana_registration").available,
    true,
  );
  assert.equal(
    decideCoursePurchaseAvailability(
      { ...base, status: "inactive" },
      "tavana_registration",
    ).available,
    false,
  );
  assert.equal(
    decideCoursePurchaseAvailability(
      { ...base, commerceRowFound: false },
      "tavana_registration",
    ).available,
    false,
  );
  assert.equal(
    decideCoursePurchaseAvailability(
      { ...base, trustedTavanaLink: false },
      "tavana_registration",
    ).available,
    false,
  );
});

test("client-only Tavana flags are not part of the purchase policy", () => {
  const source = readFileSync("lib/coursePurchaseAvailability.ts", "utf8");
  assert.doesNotMatch(source, /isTavana|client|request|NextRequest/);
});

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
    computeUnavailableCourseIds([VALID_ID, DELETED_ID], [VALID_ID]),
    [DELETED_ID],
  );
});

test("multiple existing course UUIDs keep the cart ready", () => {
  const ids = [
    "11111111-1111-1111-1111-111111111111",
    "22222222-2222-2222-2222-222222222222",
  ];
  assert.deepEqual(computeUnavailableCourseIds(ids, ids), []);
});

test("null, empty, nested, and malformed values are ignored", () => {
  assert.deepEqual(
    normalizeCourseIds([
      null,
      undefined,
      "",
      "not-a-uuid",
      [DELETED_ID],
      VALID_ID,
    ]),
    [VALID_ID],
  );
  assert.deepEqual(
    computeUnavailableCourseIds([null, "", "not-a-uuid", VALID_ID], [VALID_ID]),
    [],
  );
});

test("duplicate valid UUIDs never create an unavailable item", () => {
  assert.deepEqual(
    computeUnavailableCourseIds([VALID_ID, VALID_ID], [VALID_ID]),
    [],
  );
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

test("a mixed valid and deleted cart remains ready with valid cart data", () => {
  const ignored = computeUnavailableCourseIds(
    [VALID_ID, DELETED_ID],
    [VALID_ID],
  );
  const blocking = blockingUnavailableCourseIds(ignored, [VALID_ID]);
  const body = classifyCart(cart, blocking, "request-3");
  const parsed = parseCartResponse(200, body);
  assert.equal(parsed.status, "ready");
  assert.deepEqual(parsed.res, cart);
  assert.deepEqual(parsed.unavailableCourseIds, []);
});

test("a cart with no current course remains unavailable", () => {
  assert.deepEqual(blockingUnavailableCourseIds([DELETED_ID], []), [
    DELETED_ID,
  ]);
});

test("a visible course cannot simultaneously be unavailable", () => {
  const unavailable = computeUnavailableCourseIds(
    [VALID_ID, DELETED_ID],
    [VALID_ID],
  );
  assert.equal(unavailable.includes(VALID_ID), false);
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

test("payment reads and locks exactly the current valid course set", () => {
  const paymentRoute = readFileSync("app/api/payment/route.ts", "utf8");
  const pricingAction = readFileSync(
    "data-layer/cart/getCartPricing.ts",
    "utf8",
  );

  for (const source of [paymentRoute, pricingAction]) {
    assert.match(
      source,
      /JOIN courses (?:c|course)\s+ON (?:c|course)\.id = ANY/,
    );
    assert.doesNotMatch(source, /Cart contains an unavailable course/);
  }
  assert.match(paymentRoute, /locked_courses_id = \$4::uuid\[\]/);
  assert.match(
    paymentRoute,
    /const validCourseIds = cartRows\.rows\.map\(\(row\) => row\.course_id\)/,
  );
  assert.match(paymentRoute, /c\.status = 'active'/);
  assert.match(paymentRoute, /trusted_purchase_lms\.program_key = 'tavana'/);
});

test("generic cart remains listed-only while dedicated Tavana add is server-derived", () => {
  const cartRoute = readFileSync("app/api/cart/route.ts", "utf8");
  const tavanaRoute = readFileSync("app/api/cart/tavana/route.ts", "utf8");
  const publicCourses = readFileSync("data-layer/course/getCourses.ts", "utf8");

  assert.match(
    cartRoute,
    /WHERE id::text = \$2[\s\S]*status = 'active'[\s\S]*is_listed = TRUE/,
  );
  assert.match(tavanaRoute, /lms\.program_key = 'tavana'/);
  assert.match(tavanaRoute, /lms\.status = 'published'/);
  assert.match(tavanaRoute, /commerce\.status = 'active'/);
  assert.match(
    tavanaRoute,
    /add_to_cart\(\$1, trusted_tavana\.commerce_course_id\)/,
  );
  assert.doesNotMatch(
    tavanaRoute,
    /request\.json|isTavana|purchaseContext.*body/,
  );
  assert.match(publicCourses, /WHERE is_listed = TRUE/);
});

test("warning count and checkout disabling use the same canonical result", () => {
  const container = readFileSync(
    "features/dashboard/cart/components/CartContainer.tsx",
    "utf8",
  );
  assert.match(
    container,
    /const checkoutBlocked = unavailableCourseIds\.length > 0/,
  );
  assert.match(container, /\{checkoutBlocked && \(/);
  assert.match(container, /checkoutBlocked=\{checkoutBlocked\}/);
});
