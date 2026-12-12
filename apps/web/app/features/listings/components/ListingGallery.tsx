"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import type { ListingImage } from "../types";

export function ListingGallery({ images, title }: { images: ListingImage[]; title: string }) {
  const [mobileActive, setMobileActive] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const visible = images.slice(0, 5);

  function moveLightbox(delta: number) {
    setLightboxIndex((current) => {
      if (current === null || images.length === 0) return current;
      return (current + delta + images.length) % images.length;
    });
  }

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxIndex(null);
      if (event.key === "ArrowLeft") moveLightbox(-1);
      if (event.key === "ArrowRight") moveLightbox(1);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxIndex, images.length]);

  if (images.length === 0) {
    return <div className="aspect-4/3 w-full rounded-control bg-ink/5" />;
  }

  return (
    <>
      <div className="space-y-2 lg:hidden">
        <button
          type="button"
          onClick={() => setLightboxIndex(mobileActive)}
          className="relative aspect-4/3 w-full overflow-hidden rounded-control bg-ink/5"
        >
          <Image
            src={images[mobileActive]!.url}
            alt={`${title} — photo ${mobileActive + 1} of ${images.length}`}
            fill
            priority
            sizes="100vw"
            className="object-contain"
          />
        </button>
        {images.length > 1 && (
          <div className="scrollbar-none flex gap-2 overflow-x-auto">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setMobileActive(index)}
                aria-label={`Photo ${index + 1}`}
                className={cn(
                  "relative h-16 w-16 shrink-0 overflow-hidden rounded-control border-2",
                  index === mobileActive ? "border-primary" : "border-transparent"
                )}
              >
                <Image src={image.url} alt="" fill sizes="64px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className={cn(
          "hidden h-[min(70vh,700px)] min-h-[520px] grid-rows-2 gap-px overflow-hidden rounded-control bg-surface lg:grid",
          visible.length === 1
            ? "grid-cols-1"
            : visible.length <= 3
              ? "grid-cols-[2fr_1fr]"
              : "grid-cols-[2fr_1fr_1fr]"
        )}
      >
        {visible.map((image, index) => (
          <button
            key={image.id}
            type="button"
            onClick={() => setLightboxIndex(index)}
            className={cn(
              "group relative overflow-hidden bg-ink/5",
              index === 0 && "row-span-2",
              visible.length === 2 && index === 1 && "row-span-2",
              visible.length === 4 && index === 3 && "col-span-2"
            )}
          >
            <Image
              src={image.url}
              alt={`${title} — photo ${index + 1} of ${images.length}`}
              fill
              priority={index === 0}
              sizes={index === 0 ? "45vw" : "22vw"}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.015]"
            />
            {index === 4 && images.length > 5 && (
              <span className="absolute inset-0 flex items-center justify-center bg-ink/45 text-2xl font-semibold text-white">
                + {images.length - 5}
              </span>
            )}
          </button>
        ))}
      </div>

      {lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} photos`}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-ink/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo viewer"
            className="tap-target absolute right-4 top-4 z-20 flex items-center justify-center rounded-full text-white hover:bg-white/10"
          >
            <CloseIcon className="h-7 w-7" />
          </button>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); moveLightbox(-1); }}
              aria-label="Previous photo"
              className="tap-target absolute left-3 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/10 sm:left-6"
            >
              <ChevronLeftIcon className="h-8 w-8" />
            </button>
          )}

          <div className="relative h-full w-full max-w-5xl" onClick={(event) => event.stopPropagation()}>
            <Image
              src={images[lightboxIndex]!.url}
              alt={`${title} — photo ${lightboxIndex + 1} of ${images.length}`}
              fill
              sizes="100vw"
              className="object-contain"
            />
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); moveLightbox(1); }}
              aria-label="Next photo"
              className="tap-target absolute right-3 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full text-white hover:bg-white/10 sm:right-6"
            >
              <ChevronRightIcon className="h-8 w-8" />
            </button>
          )}

          <span className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-pill bg-ink/70 px-3 py-1 text-sm font-medium text-white">
            {lightboxIndex + 1} / {images.length}
          </span>
        </div>
      )}
    </>
  );
}
