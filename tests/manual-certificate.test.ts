import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  hasValidCertificateImageSignature,
  normalizeCertificateDigits,
  validateManualCertificateFields,
} from "../lib/manualCertificateValidation.ts";

const validFields = {
  firstNameFa: "علی",
  lastNameFa: "احمدی",
  firstNameEn: "Ali",
  lastNameEn: "Ahmadi",
  nationalCode: "۱۲۳۴۵۶۷۸۹۰",
  companyName: "فرتاک",
  courseId: "course-id",
};

test("manual certificate normalizes Persian and Arabic digits", () => {
  assert.equal(normalizeCertificateDigits(" ۱۲۳٤٥۶۷۸۹۰ "), "1234567890");
});

test("manual certificate requires recipient, company, course, and a 10-digit ID", () => {
  assert.deepEqual(validateManualCertificateFields(validFields), {});
  const errors = validateManualCertificateFields({
    ...validFields,
    firstNameFa: " ",
    companyName: "",
    nationalCode: "۱۲۳",
  });
  assert.match(errors.firstNameFa, /الزامی/);
  assert.match(errors.companyName, /الزامی/);
  assert.match(errors.nationalCode, /۱۰ رقم/);
});

test("manual certificate verifies supported image magic bytes", () => {
  assert.equal(
    hasValidCertificateImageSignature(
      Uint8Array.from([0xff, 0xd8, 0xff, 0x00]),
      "image/jpeg",
    ),
    true,
  );
  assert.equal(
    hasValidCertificateImageSignature(
      Uint8Array.from([0x89, 0x50, 0x4e, 0x47]),
      "image/png",
    ),
    false,
  );
});

test("manual endpoint is admin-only, stateless, and uses the shared input", () => {
  const route = readFileSync(
    "app/api/admin/certificates/manual/route.ts",
    "utf8",
  );
  const studentPage = readFileSync(
    "app/(userDashboard)/dashboard/certificate/[href]/page.tsx",
    "utf8",
  );
  const renderer = readFileSync(
    "features/dashboard/certificate/Certificate.tsx",
    "utf8",
  );

  assert.match(route, /await requireAdmin\(\)/);
  assert.match(route, /isTrustedSameOriginMutation/);
  assert.match(route, /CertificateGenerationInput/);
  assert.doesNotMatch(route, /INSERT\s+INTO/i);
  assert.match(studentPage, /saveCertificate/);
  assert.match(studentPage, /userCertificateInput/);
  assert.match(renderer, /CertificateGenerationInput/);
});
