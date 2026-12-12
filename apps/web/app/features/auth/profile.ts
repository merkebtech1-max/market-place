"use client";

import { useEffect, useState } from "react";
import { authenticatedApiRequest } from "@/lib/auth";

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
  hasGoogleIdentity: boolean;
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  role: "USER" | "MODERATOR" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED" | "DELETED";
}

export function accountAvatarUrl(avatarKey: string | null | undefined) {
  if (!avatarKey) return undefined;
  if (/^https?:\/\//.test(avatarKey) || avatarKey.startsWith("/")) return avatarKey;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api").replace(/\/$/, "");
  const storageBase = process.env.NEXT_PUBLIC_STORAGE_BASE_URL?.replace(/\/$/, "") ?? `${apiBase}/storage`;
  return `${storageBase}/${avatarKey}`;
}

export async function getAccountProfile() {
  const response = await authenticatedApiRequest<{ success: true; data: AccountProfile }>(
    "/auth/me",
    { cache: "no-store" }
  );
  return response.data;
}

export async function updateAccountProfile(input: { displayName: string; bio: string }) {
  const response = await authenticatedApiRequest<{ success: true; data: AccountProfile }>(
    "/auth/me",
    { method: "PATCH", body: JSON.stringify(input) }
  );
  if (typeof window !== "undefined") window.dispatchEvent(new Event("merkeb:profile-updated"));
  return response.data;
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
