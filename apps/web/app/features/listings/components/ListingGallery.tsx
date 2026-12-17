"use client";

import { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { ChevronLeftIcon, ChevronRightIcon, CloseIcon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import type { ListingImage } from "../types";

export function ListingGallery({ images, title }: { images: ListingImage[]; title: string }) {
  const [mobileActive, setMobileActive] = useState(0);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const visibleIndices = [
    mobileActive,
    ...images
      .slice(0, 5)
      .map((_, index) => index)
      .filter((index) => index !== mobileActive)
      .slice(0, 4),
  ];

  const moveLightbox = useCallback((delta: number) => {
    setLightboxIndex((current) => {
      if (current === null || images.length === 0) return current;
      return (current + delta + images.length) % images.length;
    });
  }, [images.length]);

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
  }, [lightboxIndex, moveLightbox]);

  if (images.length === 0) {
    return (
      <div className="flex aspect-[4/5] w-full items-center justify-center rounded-card bg-gradient-to-br from-primary-soft/60 via-surface to-ink/5 ring-1 ring-black/5 sm:aspect-[4/3]">
        <div className="text-center text-ink-muted">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/70">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-6 w-6" aria-hidden="true">
              <path d="M4 7h3l1.2-2h7.6L17 7h3v11H4V7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
          <p className="text-sm font-medium">No photos available</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3 lg:hidden">
        <div className="relative overflow-hidden rounded-card bg-ink/[0.03] ring-1 ring-black/5">
          <button
            type="button"
            onClick={() => setLightboxIndex(mobileActive)}
            className="relative aspect-[4/5] w-full sm:aspect-[4/3]"
            aria-label={`Open photo ${mobileActive + 1}`}
          >
            <Image
              src={images[mobileActive]!.url}
              alt={`${title} — photo ${mobileActive + 1} of ${images.length}`}
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </button>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/25 to-transparent" />
          <div className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white backdrop-blur">
            {mobileActive + 1} / {images.length}
          </div>
          {images.length > 1 && (
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button
                type="button"
                onClick={() => setMobileActive((i) => (i - 1 + images.length) % images.length)}
                aria-label="Previous photo"
                className="tap-target flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-elevation-1"
              >
                <ChevronLeftIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => setMobileActive((i) => (i + 1) % images.length)}
                aria-label="Next photo"
                className="tap-target flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-ink shadow-elevation-1"
              >
                <ChevronRightIcon className="h-5 w-5" />
              </button>
            </div>
          )}
        </div>
        {images.length > 1 && (
          <div className="scrollbar-none -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {images.map((image, index) => (
              <button
                key={image.id}
                type="button"
                onClick={() => setMobileActive(index)}
                aria-label={`Photo ${index + 1}`}
                aria-current={index === mobileActive}
                className={cn(
                  "relative h-16 w-16 shrink-0 overflow-hidden rounded-control bg-ink/5 ring-2 transition sm:h-20 sm:w-20",
                  index === mobileActive ? "ring-primary" : "ring-transparent opacity-75 hover:opacity-100"
                )}
              >
                <Image src={image.url} alt="" fill sizes="80px" className="object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        className={cn(
          "hidden h-[min(72vh,720px)] min-h-[520px] grid-rows-2 gap-2 overflow-hidden rounded-card lg:grid",
          visibleIndices.length === 1
            ? "grid-cols-1"
            : visibleIndices.length <= 3
              ? "grid-cols-[2fr_1fr]"
              : "grid-cols-[2fr_1fr_1fr]"
        )}
      >
        {visibleIndices.map((imageIndex, index) => {
          const image = images[imageIndex]!;
          const isFeatured = index === 0;
          const hasHiddenImages = images.length > visibleIndices.length;

          return (
          <button
            key={image.id}
            type="button"
            onClick={() => {
              if (isFeatured) setLightboxIndex(imageIndex);
              else setMobileActive(imageIndex);
            }}
            aria-label={isFeatured ? `Open photo ${imageIndex + 1}` : `Show photo ${imageIndex + 1}`}
            className={cn(
              "group relative overflow-hidden bg-ink/5 ring-1 ring-black/5",
              index === 0 ? "rounded-l-card" : "",
              index !== 0 && "rounded-none",
              index === visibleIndices.length - 1 && visibleIndices.length > 1 ? "rounded-r-card" : "",
              index === 0 && "row-span-2",
              visibleIndices.length === 2 && index === 1 && "row-span-2",
              visibleIndices.length === 4 && index === 3 && "col-span-2"
            )}
          >
            <Image
              src={image.url}
              alt={`${title} — photo ${imageIndex + 1} of ${images.length}`}
              fill
              priority={index === 0}
              sizes={index === 0 ? "45vw" : "22vw"}
              className="object-cover transition-transform duration-300 group-hover:scale-[1.015]"
            />
            {index === visibleIndices.length - 1 && hasHiddenImages && (
              <span className="absolute inset-0 flex items-center justify-center bg-ink/45 text-2xl font-semibold text-white">
                +{images.length - visibleIndices.length}
              </span>
            )}
            <span className="absolute bottom-3 left-3 rounded-full bg-black/45 px-2 py-0.5 text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
              {imageIndex + 1}/{images.length}
            </span>
          </button>
          );
        })}
      </div>

      {lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${title} photos`}
          className="fixed inset-0 z-[100] flex cursor-zoom-out items-center justify-center bg-ink/92 p-3 backdrop-blur-sm sm:p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo viewer"
            className="tap-target absolute right-3 top-3 z-20 flex items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-4 sm:top-4"
          >
            <CloseIcon className="h-6 w-6" />
          </button>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); moveLightbox(-1); }}
              aria-label="Previous photo"
              className="tap-target absolute left-2 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:left-5"
            >
              <ChevronLeftIcon className="h-7 w-7" />
            </button>
          )}

          {/* Only the image itself stops propagation. Clicking the space
              around it bubbles to the backdrop and closes the lightbox. */}
          <div className="flex h-full w-full items-center justify-center">
            <div
              className="relative h-[calc(100dvh-16px)] w-[calc(100vw-32px)] cursor-default sm:w-[calc(100vw-120px)]"
              onClick={(event) => {
                const image = event.currentTarget.querySelector("img");
                if (!image || !image.naturalWidth || !image.naturalHeight) return;

                const bounds = image.getBoundingClientRect();
                const scale = Math.min(bounds.width / image.naturalWidth, bounds.height / image.naturalHeight);
                const width = image.naturalWidth * scale;
                const height = image.naturalHeight * scale;
                const left = bounds.left + (bounds.width - width) / 2;
                const top = bounds.top + (bounds.height - height) / 2;

                if (
                  event.clientX >= left && event.clientX <= left + width &&
                  event.clientY >= top && event.clientY <= top + height
                ) {
                  event.stopPropagation();
                }
              }}
            >
              <Image
                src={images[lightboxIndex]!.url}
                alt={`${title} — photo ${lightboxIndex + 1} of ${images.length}`}
                fill
                sizes="(max-width: 640px) calc(100vw - 32px), calc(100vw - 120px)"
                className="object-contain"
              />
            </div>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(event) => { event.stopPropagation(); moveLightbox(1); }}
              aria-label="Next photo"
              className="tap-target absolute right-2 top-1/2 z-20 flex -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 sm:right-5"
            >
              <ChevronRightIcon className="h-7 w-7" />
            </button>
          )}

          <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-sm font-medium text-white">
            <span>{lightboxIndex + 1} / {images.length}</span>
          </div>
        </div>
      )}
    </>
  );
}


