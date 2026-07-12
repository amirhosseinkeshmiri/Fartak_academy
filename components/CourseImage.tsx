"use client";

import Image from "next/image";
import { useState } from "react";

const PLACEHOLDER = "/images/placeholder.svg";
const VALID_PREFIX = "/images/courses/";

interface CourseImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

// Only paths that start with /images/courses/ are accepted.
// External URLs, empty strings, and invalid prefixes all resolve to placeholder.
function resolveSrc(src: string | null | undefined): string {
  if (!src) return PLACEHOLDER;
  const trimmed = src.trim();
  if (!trimmed.startsWith(VALID_PREFIX)) return PLACEHOLDER;
  return trimmed;
}

export function CourseImage({
  src,
  alt,
  className,
  priority,
  sizes,
}: CourseImageProps) {
  const resolved = resolveSrc(src);
  const [errored, setErrored] = useState(false);

  const imgSrc = errored ? PLACEHOLDER : resolved;

  return (
    <Image
      src={imgSrc}
      alt={alt}
      fill
      className={className}
      priority={priority}
      sizes={sizes ?? "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"}
      onError={() => setErrored(true)}
    />
  );
}
