"use client";

import { FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { CameraIcon, CheckIcon, ShieldIcon } from "@/components/ui/Icon";
import { getIsAuthenticated, getServerIsAuthenticated, subscribeAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { useTranslations } from "@/il8n/LanguageProvider";
import { PickupPhoneDialog } from "./PickupPhoneDialog";
import { getLocationTree } from "@/features/listings/api";
import {
  accountAvatarUrl,
  deleteProfileImage,
  updateAccountProfile,
  uploadProfileImage,
  useAccountProfile,
  validateProfileImage,
} from "../profile";

type LocationNode = { id: string; nameEn: string; nameAm: string; children?: LocationNode[] };

function findLocation(locations: LocationNode[], predicate: (location: LocationNode) => boolean): LocationNode | null {
  for (const location of locations) {
    if (predicate(location)) return location;
    const nested = findLocation(location.children ?? [], predicate);
    if (nested) return nested;
  }
  return null;
}

export function SettingsView() {
  const t = useTranslations();
  const isAuthenticated = useSyncExternalStore(subscribeAuthSession, getIsAuthenticated, getServerIsAuthenticated);
  const profile = useAccountProfile(isAuthenticated);
  const [nameDraft, setDisplayName] = useState<string | null>(null);
  const [bioDraft, setBio] = useState<string | null>(null);
  const [locationDraft, setLocationDraft] = useState<string | null>(null);
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const displayName = nameDraft ?? profile?.displayName ?? "";
  const bio = bioDraft ?? profile?.bio ?? "";
  const subcityId = locationDraft ?? profile?.subcityId ?? "";
  const addisAbaba = useMemo(() => findLocation(locations, (location) => /addis\s*ababa/i.test(location.nameEn)), [locations]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmPhone, setConfirmPhone] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [sharingError, setSharingError] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ url: string; file: File } | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoSaved, setPhotoSaved] = useState(false);

  // Revoke the local preview only when it is replaced or the page unmounts.
  const photoUrl = photo?.url;
  useEffect(() => {
    if (photoUrl) return () => URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  useEffect(() => {
    if (!isAuthenticated) return;
    getLocationTree().then((result) => setLocations(result as LocationNode[])).catch(() => undefined);
  }, [isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">Sign in to manage settings</h1>
        <ButtonLink href="/sign-in?mode=login&next=%2Fsettings" className="mt-6">Sign in</ButtonLink>
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await updateAccountProfile({ displayName, bio, ...(addisAbaba && subcityId ? { cityId: addisAbaba.id, subcityId } : {}) });
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  }

  async function choosePhoto(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow picking the same file again after a failed or removed upload.
    event.target.value = "";
    if (!file) return;

    const problem = validateProfileImage(file);
    setPhotoError(problem);
    setPhotoSaved(false);
    if (problem) return;

    const url = URL.createObjectURL(file);
    setPhoto({ url, file });
    setPhotoBusy(true);
    try {
      await uploadProfileImage(file);
      setPhotoSaved(true);
      setPhoto(null);
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : "Unable to upload the photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function removePhoto() {
    setPhotoBusy(true);
    setPhotoError(null);
    setPhotoSaved(false);
    try {
      await deleteProfileImage();
      setPhoto(null);
      setPhotoSaved(true);
    } catch (cause) {
      setPhotoError(cause instanceof Error ? cause.message : "Unable to remove the photo.");
    } finally {
      setPhotoBusy(false);
    }
  }

  if (!profile) return <div className="h-72 animate-pulse rounded-card bg-ink/5" />;

  async function changePhoneSharing(sharePickupPhone: boolean) {
    setSharingBusy(true);
    setSharingError("");
    try {
      await updateAccountProfile({ sharePickupPhone });
    } catch (cause) {
      setSharingError(cause instanceof Error ? cause.message : t("sellerPhone.error"));
    } finally {
      setSharingBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Profile settings</h1>
        <p className="mt-1 text-sm text-ink-muted">Manage how your marketplace profile appears to other people.</p>
      </div>

      <section className="flex gap-4 rounded-card bg-primary-soft p-5">
        <ShieldIcon className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
        <div>
          <h2 className="font-semibold text-ink">{t("sellerPhone.number")}</h2>
          {profile.pickupPhone ? (
            <>
              <p className="mt-1 text-sm text-ink-muted">{profile.pickupPhone}</p>
              <Button type="button" variant="outline" size="sm" className="mt-3" disabled={sharingBusy} onClick={() => setConfirmPhone(true)}>{t("sellerPhone.edit")}</Button>
              <label className="mt-4 flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 accent-primary" checked={profile.sharePickupPhone ?? false}
                  disabled={sharingBusy} onChange={(event) => void changePhoneSharing(event.target.checked)} />
                {t("sellerPhone.share")}
              </label>
              {sharingError && <p role="alert" className="mt-2 text-sm text-danger">{sharingError}</p>}
            </>
          ) : (
            <>
              <p className="mt-1 text-sm text-ink-muted">{t("sellerPhone.required")}</p>
              <Button type="button" size="sm" className="mt-4" onClick={() => setConfirmPhone(true)}>{t("sellerPhone.title")}</Button>
            </>
          )}
        </div>
      </section>
      {confirmPhone && (
        <PickupPhoneDialog initialPhone={profile.pickupPhone} onClose={() => setConfirmPhone(false)} onConfirmed={() => setConfirmPhone(false)} />
      )}

      <form onSubmit={submit} className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-ink">Your photo</h2>
            <p className="mt-1 text-sm text-ink-muted">Your current marketplace avatar</p>
          </div>
          <div className="flex items-center gap-4">
            <Avatar
              name={profile.displayName}
              src={photo?.url ?? accountAvatarUrl(profile.avatarKey)}
              size="lg"
            />
            <div className="flex flex-col gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={choosePhoto}
                aria-label="Choose profile photo"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  loading={photoBusy}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <CameraIcon className="h-4 w-4" /> Choose photo
                </Button>
                {profile.avatarKey && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={photoBusy}
                    onClick={removePhoto}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {(photoError || photoSaved) && (
                <p className={cn("text-xs", photoError ? "text-danger" : "text-success")}>
                  {photoError ?? "Photo saved"}
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-5 border-b border-border p-6 sm:grid-cols-[180px_1fr] sm:items-center">
          <label htmlFor="profile-name" className="font-semibold text-ink">Username</label>
          <Input id="profile-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={100} required />
        </div>

        <div className="grid gap-5 p-6 sm:grid-cols-[180px_1fr] sm:items-start">
          <label htmlFor="profile-bio" className="pt-3 font-semibold text-ink">About you</label>
          <textarea
            id="profile-bio"
            value={bio}
            onChange={(event) => setBio(event.target.value)}
            maxLength={500}
            rows={5}
            placeholder="Tell us more about yourself and what you sell"
            className="w-full rounded-control border border-border bg-surface p-4 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="grid gap-5 border-t border-border p-6 sm:grid-cols-[180px_1fr] sm:items-start">
          <div>
            <p className="font-semibold text-ink">My location</p>
            <p className="mt-1 text-xs text-ink-muted">Used on your public profile</p>
          </div>
          <div className="space-y-3">
            <Select label="City" value={addisAbaba?.id ?? ""} disabled>
              {addisAbaba && <option value={addisAbaba.id}>Addis Ababa</option>}
            </Select>
            <Select label="Sub-city / area" value={subcityId} onChange={(event) => setLocationDraft(event.target.value)} disabled={!addisAbaba}>
              <option value="">Select a sub-city</option>
              {addisAbaba?.children?.map((subcity) => <option key={subcity.id} value={subcity.id}>{subcity.nameEn}</option>)}
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-ink/2 p-4">
          {error && <p className="mr-auto text-sm text-danger">{error}</p>}
          {saved && <p className="mr-auto flex items-center gap-1.5 text-sm text-success"><CheckIcon className="h-4 w-4" /> Profile saved</p>}
          <Button type="submit" loading={saving}>Save changes</Button>
        </div>
      </form>

    </div>
  );
}
