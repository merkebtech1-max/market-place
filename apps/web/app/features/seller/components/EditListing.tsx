"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { useLanguage } from "@/il8n/LanguageProvider";
import { storageImageUrl } from "@/lib/storage";
import {
  deleteListingImage,
  reorderListingImages,
  uploadListingImage,
} from "@/features/listings/api";
import { updateMyListing } from "../actions";
import { getMyListing } from "../queries";
import type { SellerListing } from "../types";

const MAX_PHOTOS = 5;

/** These statuses always mean a buyer transaction is attached to the listing. */
const TRANSACTION_LOCKED_STATUSES = new Set(["sold", "reserved"]);

type QueuedPhoto = { file: File; previewUrl: string };

/** Parses birr text ("4500", "4,500.50") to integer cents; NaN when invalid. */
function birrToCents(text: string) {
  const clean = text.replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return Number.NaN;
  const [whole = "0", frac = ""] = clean.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0").slice(0, 2));
}

export function EditListing({ id }: { id: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [listing, setListing] = useState<SellerListing | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [negotiable, setNegotiable] = useState(false);
  const [swap, setSwap] = useState(false);
  const [errors, setErrors] = useState<{ title?: string; price?: string }>({});
  const [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [imageBusy, setImageBusy] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getMyListing(id)
      .then((l) => {
        if (cancelled) return;
        setLoadError(null);
        setListing(l);
        if (!l) return;
        setTitle(l.title);
        setDescription(l.description);
        setPrice(String(l.priceCents / 100));
        setNegotiable(l.isNegotiable);
        setSwap(l.acceptsSwap);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setLoadError(cause instanceof Error ? cause.message : t("dashboard.loadError"));
        setListing(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id, reloadKey, t]);

  // Revoke queued blob URLs on unmount only; individual removals revoke their
  // own URL so the remaining previews stay valid.
  const photosRef = useRef(photos);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);
  useEffect(() => {
    return () => {
      for (const photo of photosRef.current) URL.revokeObjectURL(photo.previewUrl);
    };
  }, []);

  if (listing === undefined) {
    return (
      <Container className="max-w-2xl space-y-3 px-3 py-6">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-28 w-full" />
      </Container>
    );
  }
  if (listing === null || TRANSACTION_LOCKED_STATUSES.has(listing.status)) {
    return (
      <Container className="max-w-md px-3 py-10">
        <EmptyState
          title={t(listing ? "dashboard.editLockedTitle" : "dashboard.editMissingTitle")}
          body={loadError ?? t(listing ? "dashboard.editLockedBody" : "dashboard.editMissingBody")}
          action={
            loadError ? <Button onClick={() => { setListing(undefined); setReloadKey((key) => key + 1); }}>{t("notif.retry")}</Button>
              : <Button onClick={() => router.push("/dashboard/listings")}>{t("dashboard.backToListings")}</Button>
          }
        />
      </Container>
    );
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const cents = birrToCents(price);
    const next = {
      title: title.trim() ? undefined : t("dashboard.errTitle"),
      price: Number.isSafeInteger(cents) && cents >= (listing.status === "draft" ? 0 : 1) ? undefined : t("dashboard.errPrice"),
    };
    setErrors(next);
    if (next.title || next.price) return;
    setSaving(true);
    setSaveError(null);
    try {
      await updateMyListing(id, {
        title,
        description,
        priceCents: cents,
        isNegotiable: negotiable,
        acceptsSwap: swap,
        attributes: listing.savedAttributes,
        isDraft: listing.status === "draft",
      });
      for (const photo of photos) {
        const { image } = await uploadListingImage(id, photo.file);
        setListing((current) => current && ({
          ...current,
          images: [...current.images, {
            id: image.id,
            url: storageImageUrl(image.storageKey),
            width: image.width ?? 1200,
            height: image.height ?? 900,
          }],
        }));
        removeQueuedPhoto(photo.previewUrl);
      }
      router.push(listing.status === "draft" ? "/dashboard/listings?status=draft" : "/dashboard/listings");
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Unable to save the listing.");
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const available = Math.max(0, MAX_PHOTOS - listing.images.length - photos.length);
    const nextFiles = Array.from(event.target.files ?? [])
      .filter((file) => file.type.startsWith("image/"))
      .slice(0, available);
    if (nextFiles.length > 0) {
      setPhotos((prev) => [
        ...prev,
        ...nextFiles.map((file) => ({ file, previewUrl: URL.createObjectURL(file) })),
      ]);
    }
    // Allow picking the same file again after removing it from the queue.
    event.target.value = "";
  };

  const removeQueuedPhoto = (previewUrl: string) => {
    setPhotos((prev) => {
      const target = prev.find((photo) => photo.previewUrl === previewUrl);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((photo) => photo.previewUrl !== previewUrl);
    });
  };

  const removeImage = async (imageId: string) => {
    if (!listing) return;
    // Drafts may be emptied while being assembled; a published listing must
    // always keep at least one photo (also enforced by the API).
    if (listing.status !== "draft" && listing.images.length <= 1) {
      setSaveError(t("dashboard.cannotRemoveLastPhoto"));
      return;
    }
    if (!window.confirm(t("dashboard.removePhotoConfirm"))) return;
    setImageBusy(imageId);
    setSaveError(null);
    try {
      await deleteListingImage(imageId);
      setListing({
        ...listing,
        images: listing.images.filter((image) => image.id !== imageId),
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : t("dashboard.photoActionError"));
    } finally {
      setImageBusy(null);
    }
  };

  const moveImage = async (index: number, direction: -1 | 1) => {
    if (!listing) return;
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= listing.images.length) return;
    const reordered = [...listing.images];
    const currentImage = reordered[index];
    const adjacentImage = reordered[nextIndex];
    if (!currentImage || !adjacentImage) return;
    reordered[index] = adjacentImage;
    reordered[nextIndex] = currentImage;
    setImageBusy(currentImage.id);
    setSaveError(null);
    try {
      await reorderListingImages(id, reordered.map((image) => image.id));
      setListing({ ...listing, images: reordered });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : t("dashboard.photoActionError"));
    } finally {
      setImageBusy(null);
    }
  };

  const canEditPhotos = !TRANSACTION_LOCKED_STATUSES.has(listing.status);

  return (
    <Container className="max-w-2xl px-3 py-4 sm:py-8">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-ink">{t("dashboard.editTitle")}</h1>
          <p className="mt-1 text-sm text-ink-muted">Update details and keep your photos clear and in the right order.</p>
        </div>
      </div>

      <form onSubmit={save} className="space-y-5 rounded-card border border-border bg-surface p-4 shadow-elevation-1 sm:p-5">
        {canEditPhotos && (
          <section aria-labelledby="listing-photos" className="space-y-3">
            <div className="flex items-end justify-between gap-3">
              <div>
                <h2 id="listing-photos" className="text-sm font-semibold text-ink">
                  {t("dashboard.photos")}
                </h2>
                <p className="mt-1 text-xs text-ink-muted">First photo is the cover. Use arrows to reorder.</p>
              </div>
              <span className="rounded-full bg-ink/5 px-2.5 py-1 text-xs font-medium text-ink-muted">
                {listing.images.length + photos.length}/{MAX_PHOTOS}
              </span>
            </div>

            {listing.images.length + photos.length > 0 ? (
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {listing.images.map((image, index) => (
                  <li key={image.id} className="overflow-hidden rounded-card border border-border bg-surface">
                    <div className="relative aspect-[4/5] bg-ink/5">
                      <Image
                        src={image.url}
                        alt=""
                        fill
                        sizes="(max-width: 640px) 45vw, 200px"
                        className="object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {index === 0 ? t("dashboard.coverPhoto") : `#${index + 1}`}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 p-2">
                      <button
                        type="button"
                        className="rounded-md border border-border px-2 py-2 text-xs text-ink disabled:opacity-40"
                        disabled={index === 0 || imageBusy !== null}
                        onClick={() => moveImage(index, -1)}
                        aria-label={`Move photo ${index + 1} earlier`}
                      >
                        ←
                      </button>
                      <button
                        type="button"
                        className="rounded-md border border-border px-2 py-2 text-xs text-danger disabled:opacity-40"
                        disabled={(listing.status !== "draft" && listing.images.length <= 1) || imageBusy !== null}
                        onClick={() => removeImage(image.id)}
                        aria-label={`Remove photo ${index + 1}`}
                      >
                        {t("dashboard.removePhoto")}
                      </button>
                      <button
                        type="button"
                        className="rounded-md border border-border px-2 py-2 text-xs text-ink disabled:opacity-40"
                        disabled={index === listing.images.length - 1 || imageBusy !== null}
                        onClick={() => moveImage(index, 1)}
                        aria-label={`Move photo ${index + 1} later`}
                      >
                        →
                      </button>
                    </div>
                  </li>
                ))}
                {photos.map((photo) => (
                  <li
                    key={photo.previewUrl}
                    className="overflow-hidden rounded-card border border-dashed border-primary/40 bg-primary-soft/30"
                  >
                    <div className="relative aspect-[4/5] bg-ink/5">
                      <Image
                        src={photo.previewUrl}
                        alt=""
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 45vw, 200px"
                        className="object-cover"
                      />
                      <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
                        {t("dashboard.newPhoto")}
                      </span>
                    </div>
                    <div className="p-2">
                      <button
                        type="button"
                        className="w-full rounded-md border border-border px-2 py-2 text-xs text-danger disabled:opacity-40"
                        disabled={saving || imageBusy !== null}
                        onClick={() => removeQueuedPhoto(photo.previewUrl)}
                        aria-label={t("dashboard.removePhoto")}
                      >
                        {t("dashboard.removePhoto")}
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="rounded-card border border-dashed border-border bg-ink/[0.02] p-6 text-center text-sm text-ink-muted">
                {t("sell.draftPhotoHint")}
              </div>
            )}

            <label className="block text-sm font-medium text-ink">
              {t("dashboard.addPhoto")}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={listing.images.length + photos.length >= MAX_PHOTOS}
                onChange={handlePhotoChange}
                className="mt-1.5 block w-full rounded-control border border-border bg-surface p-2 text-sm font-normal file:mr-3 file:rounded-control file:border-0 file:bg-primary-soft file:px-3 file:py-2 file:text-primary"
              />
              <span className="mt-1 block text-xs font-normal text-ink-muted">
                {listing.images.length + photos.length >= MAX_PHOTOS
                  ? t("dashboard.photoLimit")
                  : photos.length > 0
                    ? `${photos.length} new photo${photos.length === 1 ? "" : "s"} will upload when you save.`
                    : t("dashboard.addPhotoHelp")}
              </span>
            </label>
          </section>
        )}

        <Input label={t("dashboard.fieldTitle")} value={title} onChange={(e) => setTitle(e.target.value)} error={errors.title} maxLength={100} />
        <Input
          label={t("dashboard.fieldPrice")}
          inputMode="decimal"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          prefix="ETB"
          error={errors.price}
        />
        <label className="block text-sm font-medium text-ink">
          {t("dashboard.fieldDescription")}
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            maxLength={2000}
            className="mt-1.5 w-full rounded-control border border-border bg-surface p-3 text-sm font-normal focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-3 rounded-control border border-border px-3 py-3 text-sm text-ink">
            <input type="checkbox" checked={negotiable} onChange={(e) => setNegotiable(e.target.checked)} className="h-5 w-5 accent-primary" />
            {t("common.negotiable")}
          </label>
          <label className="flex items-center gap-3 rounded-control border border-border px-3 py-3 text-sm text-ink">
            <input type="checkbox" checked={swap} onChange={(e) => setSwap(e.target.checked)} className="h-5 w-5 accent-primary" />
            {t("common.openToSwap")}
          </label>
        </div>
        {saveError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {saveError}
          </p>
        )}
        <div className="flex flex-col gap-2 xs:flex-row">
          <Button type="button" variant="outline" className="flex-1" onClick={() => router.push("/dashboard/listings")}>
            {t("chat.cancel")}
          </Button>
          <Button type="submit" className="flex-1" disabled={saving || imageBusy !== null}>
            {saving ? "Saving..." : t(listing.status === "draft" ? "sell.saveDraft" : "dashboard.save")}
          </Button>
        </div>
      </form>
    </Container>
  );
}

