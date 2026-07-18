import { courseType } from "@/features/courses/types/course";
import type { CartPricing } from "@/lib/cartPricing";

export type cartType = {
  uuid: string;
  courses: courseType[];
  total: number;
  status: "pending" | "completed";
  discountCode?: string;
  pricing: CartPricing;
};
