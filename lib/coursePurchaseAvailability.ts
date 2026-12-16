export type CoursePurchaseContext = "public_catalog" | "tavana_registration";

export type CourseAvailabilityFacts = {
  commerceRowFound: boolean;
  status: string | null;
  isListed: boolean | null;
  trustedTavanaLink: boolean;
};

export type CourseAvailabilityDecision = {
  available: boolean;
  reason:
    | "available"
    | "missing_commerce_course"
    | "inactive_commerce_course"
    | "not_publicly_listed"
    | "missing_tavana_link";
};

export function decideCoursePurchaseAvailability(
  facts: CourseAvailabilityFacts,
  context: CoursePurchaseContext,
): CourseAvailabilityDecision {
  if (!facts.commerceRowFound) {
    return { available: false, reason: "missing_commerce_course" };
  }
  if (facts.status !== "active") {
    return { available: false, reason: "inactive_commerce_course" };
  }
  if (context === "tavana_registration") {
    return facts.trustedTavanaLink
      ? { available: true, reason: "available" }
      : { available: false, reason: "missing_tavana_link" };
  }
  return facts.isListed
    ? { available: true, reason: "available" }
    : { available: false, reason: "not_publicly_listed" };
}
