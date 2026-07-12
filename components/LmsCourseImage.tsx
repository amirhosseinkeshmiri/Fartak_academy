"use client";

import Image from "next/image";
import { useState } from "react";

const PLACEHOLDER = "/images/placeholder.svg";
const VALID_PREFIX = "/images/lms/courses/";

interface LmsCourseImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

function resolveSrc(src: string | null | undefined): string {
  if (!src) return PLACEHOLDER;
  const trimmed = src.trim();
  if (!trimmed.startsWith(VALID_PREFIX)) return PLACEHOLDER;
  return trimmed;
}

export function LmsCourseImage({
  src,
  alt,
  className,
  priority,
  sizes,
}: LmsCourseImageProps) {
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
