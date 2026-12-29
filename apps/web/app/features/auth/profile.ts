"use client";

import { useEffect, useState } from "react";
import { authenticatedApiRequest } from "@/lib/auth";
import { storageImageUrl } from "@/lib/storage";

export interface AccountProfile {
  id: string;
  phone: string | null;
  email: string | null;
  displayName: string;
  avatarKey: string | null;
  bio: string | null;
  cityId: string | null;
  subcityId: string | null;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  pickupPhone: string | null;
  sharePickupPhone: boolean;
  hasGoogleIdentity: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  role: "USER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
}

export function accountAvatarUrl(avatarKey: string | null | undefined) {
  if (!avatarKey) return undefined;
  return storageImageUrl(avatarKey);
}

export const PROFILE_IMAGE_MAX_SIZE = 3 * 1024 * 1024;
const PROFILE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateProfileImage(file: File) {
  if (!PROFILE_IMAGE_TYPES.includes(file.type)) {
    return "Choose a JPEG, PNG, or WebP image.";
  }
  if (file.size > PROFILE_IMAGE_MAX_SIZE) {
    return "Profile photos must be 3 MB or smaller.";
  }
  return null;
}

/** Presign → direct R2 PUT → confirm, reusing the storage module endpoints. */
export async function uploadProfileImage(file: File) {
  const { uploadUrl, storageKey } = await authenticatedApiRequest<{
    success: true;
    uploadUrl: string;
    storageKey: string;
  }>("/storage/profile/upload-url", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      fileSize: file.size,
    }),
  });

  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!uploadResponse.ok) {
    throw new Error("Unable to upload the photo. Please try again.");
  }

  const result = await authenticatedApiRequest<{ success: true; avatarKey: string }>(
    "/storage/profile/confirm-upload",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storageKey }),
    }
  );
  window.dispatchEvent(new Event("merkeb:profile-updated"));
  return result.avatarKey;
}

export async function deleteProfileImage() {
  await authenticatedApiRequest("/storage/profile/avatar", { method: "DELETE" });
  window.dispatchEvent(new Event("merkeb:profile-updated"));
}

export async function getAccountProfile() {
  const response = await authenticatedApiRequest<{ success: true; data: AccountProfile }>(
    "/auth/me",
    { cache: "no-store" }
  );
  return response.data;
}

export async function updateAccountProfile(input: { displayName?: string; bio?: string; sharePickupPhone?: boolean; cityId?: string; subcityId?: string }) {
  const response = await authenticatedApiRequest<{ success: true; data: AccountProfile }>(
    "/auth/me",
    { method: "PATCH", body: JSON.stringify(input) }
  );
  if (typeof window !== "undefined") window.dispatchEvent(new Event("merkeb:profile-updated"));
  return response.data;
}

export async function confirmPickupPhone(phone: string) {
  await authenticatedApiRequest("/auth/me/pickup-phone", {
    method: "POST",
    body: JSON.stringify({ phone }),
  });
  window.dispatchEvent(new Event("merkeb:profile-updated"));
}

export function useAccountProfile(isAuthenticated: boolean) {
  const [profile, setProfile] = useState<AccountProfile>();

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;
    const load = () => {
      getAccountProfile()
        .then((next) => { if (!cancelled) setProfile(next); })
        .catch(() => undefined);
    };
    load();
    window.addEventListener("merkeb:profile-updated", load);
    return () => {
      cancelled = true;
      window.removeEventListener("merkeb:profile-updated", load);
    };
  }, [isAuthenticated]);

  return isAuthenticated ? profile : undefined;
}
