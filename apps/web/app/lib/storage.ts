const API_BASE_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api").replace(/\/$/, "");
const STORAGE_BASE_URL = (
  process.env.NEXT_PUBLIC_STORAGE_BASE_URL ?? `${API_BASE_URL}/storage`
).replace(/\/$/, "");

export function storageImageUrl(storageKey: string | null | undefined): string {
  if (!storageKey) return "/image/logo.jpg";
  if (/^(https?:\/\/|\/|data:|blob:)/.test(storageKey)) return storageKey;
  return `${STORAGE_BASE_URL}/${storageKey.replace(/^\/+/, "")}`;
}
