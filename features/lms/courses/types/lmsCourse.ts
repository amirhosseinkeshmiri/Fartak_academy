export type LmsCourseStatus = "draft" | "published" | "archived";

export interface LmsCourse {
  id: string;
  slug: string;
  title: string;
  title_en: string | null;
  description: string | null;
  image: string | null;
  status: LmsCourseStatus;
  price: number;
  instructor_name: string | null;
  instructor_bio: string | null;
  commerce_course_id: string | null;
  created_at: string;
  updated_at: string;
}

export type LmsCourseListItem = Pick<
  LmsCourse,
  "id" | "slug" | "title" | "title_en" | "image" | "status" | "price" | "instructor_name"
>;
