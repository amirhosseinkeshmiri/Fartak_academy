"use client";

import Image from "next/image";
import { publicImageProxyUrl } from "@/lib/publicImagePath";

interface LmsCourseImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function LmsCourseImage({
  src,
  alt,
  className,
  priority,
  sizes,
}: LmsCourseImageProps) {
  return (
    <Image
      src={publicImageProxyUrl(src, "lms-course")}
      alt={alt}
      fill
      className={className}
      priority={priority}
      sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
    />
  );
}
