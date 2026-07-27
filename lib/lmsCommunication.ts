export const LMS_CONVERSATION_TYPES = [
  "mentor_student",
  "mentor_teacher",
] as const;

export type LmsConversationType = (typeof LMS_CONVERSATION_TYPES)[number];
export type LmsRole = "user" | "admin" | "teacher" | "mentor";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isCanonicalUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function courseTeacherRoleAction(
  role: string,
): "keep" | "promote" | "reject" {
  if (role === "teacher" || role === "admin") return "keep";
  if (role === "user") return "promote";
  return "reject";
}

export type ChatAccessFacts = {
  role: LmsRole;
  userId: string;
  conversationType: LmsConversationType;
  mentorId: string;
  studentId: string | null;
  teacherId: string | null;
  mentorCurrentlyAssigned: boolean;
  teacherCurrentlyAssigned: boolean;
};

export function canAccessLmsChat(facts: ChatAccessFacts): boolean {
  if (facts.role === "admin") return true;

  if (facts.conversationType === "mentor_student") {
    return (
      (facts.role === "mentor" &&
        facts.userId === facts.mentorId &&
        facts.mentorCurrentlyAssigned) ||
      (facts.role === "user" && facts.userId === facts.studentId)
    );
  }

  if (!facts.mentorCurrentlyAssigned || !facts.teacherCurrentlyAssigned) {
    return false;
  }

  return (
    (facts.role === "mentor" && facts.userId === facts.mentorId) ||
    (facts.role === "teacher" && facts.userId === facts.teacherId)
  );
}

export function canSendLmsChatMessage(facts: ChatAccessFacts): boolean {
  if (facts.role === "admin") return false;
  if (facts.conversationType === "mentor_student") {
    return (
      facts.mentorCurrentlyAssigned &&
      ((facts.role === "mentor" && facts.userId === facts.mentorId) ||
        (facts.role === "user" && facts.userId === facts.studentId))
    );
  }
  return canAccessLmsChat(facts);
}
