"use client";

import Image from "next/image";
import { publicImageProxyUrl } from "@/lib/publicImagePath";

interface BlogImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
  priority?: boolean;
  sizes?: string;
}

export function BlogImage({ src, alt, className, priority, sizes }: BlogImageProps) {
  return (
    <Image
      src={publicImageProxyUrl(src, "blog")}
      alt={alt}
      fill
      className={className}
      priority={priority}
      sizes={sizes ?? "100vw"}
    />
  );
}
