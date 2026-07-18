"use client";

import Image from "next/image";
import { publicImageProxyUrl } from "@/lib/publicImagePath";

interface CourseImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function CourseImage({
  src,
  alt,
  className,
  priority,
  sizes,
}: CourseImageProps) {
  return (
    <Image
      src={publicImageProxyUrl(src, "course")}
      alt={alt}
      fill
      className={className}
      priority={priority}
      sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
    />
  );
}
