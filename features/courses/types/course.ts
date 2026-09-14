import type { CourseCommercialStatus } from "@/lib/courseCommercialStatus";

export interface courseType {
  id: string;
  title: string;
  title_en: string;
  description: string;
  teacher: string;
  image: string | null;
  price: number;
  status: string;
  commercial_status: CourseCommercialStatus;
  created_at: string;
  display_course_date: string;
  students: number;
  duration: number;
  href: string;
  sign_href: string | null;
  spot_license: string | null;
}

export interface AdminCourse extends courseType {
  display_student_count: number;
  actual_student_count: number;
}
