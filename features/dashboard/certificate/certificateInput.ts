import type { courseType } from "@/features/courses/types/course";
import { publicImageProxyUrl } from "@/lib/publicImagePath";
import type { UserInfoPayload } from "@/types/userInfo";

export type CertificateGenerationInput = {
  recipient: {
    firstNameFa: string;
    lastNameFa: string;
    firstNameEn: string;
    lastNameEn: string;
    nationalCode: string;
    companyNameFa: string;
    companyNameEn: string;
    honorificFa?: string;
    honorificEn?: string;
  };
  course: {
    id: string;
    titleFa: string;
    titleEn: string;
    durationHours: number;
    displayDate: string;
    instructorName: string;
  };
  certificateId: string;
  instructorImage?: {
    src: string;
    kind: "signature" | "photo";
  };
};

/** Maps the existing student records into the renderer's generic payload. */
export function userCertificateInput(
  user: UserInfoPayload,
  course: courseType,
  certificateId: string,
): CertificateGenerationInput {
  const instructorImage = course.sign_href
    ? {
        src: publicImageProxyUrl(
          course.sign_href.startsWith("/")
            ? course.sign_href
            : `/images/courses/signs/${course.sign_href}.jpg`,
          "course",
        ),
        kind: "signature" as const,
      }
    : undefined;

  return {
    recipient: {
      firstNameFa: user.first_name ?? "",
      lastNameFa: user.last_name ?? "",
      firstNameEn: user.first_name_en ?? "",
      lastNameEn: user.last_name_en ?? "",
      nationalCode: user.national_code ?? "",
      companyNameFa: user.company_name ?? "",
      companyNameEn: user.company_name_en ?? "",
      honorificFa: user.gender === "man" ? "جناب آقای" : "سرکار خانم",
      honorificEn: user.gender === "man" ? "Mr." : "Mrs.",
    },
    course: {
      id: course.id,
      titleFa: course.title,
      titleEn: course.title_en,
      durationHours: course.duration,
      displayDate: course.display_course_date,
      instructorName: course.teacher,
    },
    certificateId,
    instructorImage,
  };
}
