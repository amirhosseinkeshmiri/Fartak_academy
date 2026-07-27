export const LMS_SUBMISSION_STATUSES = [
  "submitted",
  "reviewing",
  "graded",
  "returned",
] as const;

export type LmsSubmissionStatus = (typeof LMS_SUBMISSION_STATUSES)[number];
export type LmsReviewStatus = Exclude<LmsSubmissionStatus, "submitted">;
export const INITIAL_SUBMISSION_STATUS: LmsSubmissionStatus = "submitted";

export function isReviewStatus(value: unknown): value is LmsReviewStatus {
  return (
    value === "reviewing" || value === "graded" || value === "returned"
  );
}

export function validateSubmissionScore({
  status,
  score,
  maxScore,
}: {
  status: LmsReviewStatus;
  score: unknown;
  maxScore: number;
}): number | null {
  if (score === null || score === undefined || score === "") {
    if (status === "graded") throw new Error("SCORE_REQUIRED");
    return null;
  }
  const numeric = Number(score);
  if (!Number.isFinite(numeric) || numeric < 0 || numeric > maxScore) {
    throw new Error("SCORE_OUT_OF_RANGE");
  }
  return numeric;
}
