export type CourseDependencies = {
  has_enrollment: boolean;
  has_certificate: boolean;
  has_cart_history: boolean;
  has_lms_course: boolean;
};

export const COURSE_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidCourseId(id: string): boolean {
  return COURSE_ID_PATTERN.test(id);
}

export function shouldArchiveCourse(dependencies: CourseDependencies): boolean {
  return (
    dependencies.has_enrollment ||
    dependencies.has_certificate ||
    dependencies.has_cart_history ||
    dependencies.has_lms_course
  );
}
