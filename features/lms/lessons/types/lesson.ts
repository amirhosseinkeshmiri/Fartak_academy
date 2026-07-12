export interface LmsLesson {
  id: string;
  chapter_id: string;
  title: string;
  content: string | null;
  order_index: number;
  duration_min: number | null;
  created_at: string;
  updated_at: string;
}
