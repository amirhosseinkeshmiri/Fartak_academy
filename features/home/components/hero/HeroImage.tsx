"use client";
import Image from "next/image";
import { useEffect, useState } from "react";

const heroSlides = [
  "/images/heroSlides/slide1.jpg",
  "/images/heroSlides/slide2.jpg",
  "/images/heroSlides/slide3.jpg",
  "/images/heroSlides/slide4.jpg",
  "/images/heroSlides/slide5.jpg",
  "/images/heroSlides/slide6.jpg",
];

const ROTATION_MS = 3000;
const TRANSITION_MS = 1000;

type CarouselState = {
  activeIndex: number;
  previousIndex: number | null;
  transitionReady: boolean;
  hasAdvanced: boolean;
};

function HeroImage() {
  const [carousel, setCarousel] = useState<CarouselState>({
    activeIndex: 0,
    previousIndex: null,
    transitionReady: false,
    hasAdvanced: false,
  });

  useEffect(() => {
    const interval = setInterval(() => {
      setCarousel((current) => {
        if (current.previousIndex !== null) return current;
        return {
          activeIndex: (current.activeIndex + 1) % heroSlides.length,
          previousIndex: current.activeIndex,
          transitionReady: false,
          hasAdvanced: true,
        };
      });
    }, ROTATION_MS);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!carousel.transitionReady || carousel.previousIndex === null) return;

    const timeout = window.setTimeout(() => {
      setCarousel((current) => ({
        ...current,
        previousIndex: null,
        transitionReady: false,
      }));
    }, TRANSITION_MS);

    return () => window.clearTimeout(timeout);
  }, [carousel.previousIndex, carousel.transitionReady]);

  const renderedSlides = [
    { index: carousel.activeIndex, active: true },
    ...(carousel.previousIndex === null
      ? []
      : [{ index: carousel.previousIndex, active: false }]),
  ];

  return (
    <>
      {renderedSlides.map(({ index, active }) => (
        <Image
          key={heroSlides[index]}
          src={heroSlides[index]}
          alt={active ? `Hero Slide ${index + 1}` : ""}
          aria-hidden={!active}
          fill
          priority={active && !carousel.hasAdvanced && index === 0}
          sizes="100vw"
          unoptimized={process.env.NODE_ENV === "development"}
          onLoad={() => {
            if (!active) return;
            setCarousel((current) =>
              current.previousIndex !== null &&
              current.activeIndex === index &&
              !current.transitionReady
                ? { ...current, transitionReady: true }
                : current,
            );
          }}
          className={`object-cover transition-opacity duration-1000 ${
            active || !carousel.transitionReady
              ? "opacity-100"
              : "opacity-0"
          }`}
        />
      ))}
    </>
  );
}

export default HeroImage;
