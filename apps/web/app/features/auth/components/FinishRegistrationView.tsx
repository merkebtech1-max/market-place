"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { getLocationTree } from "@/features/listings/api";
import { getIsAuthenticated, getServerIsAuthenticated, subscribeAuthSession } from "@/lib/auth";
import { useTranslations } from "@/il8n/LanguageProvider";
import { updateAccountProfile, useAccountProfile } from "../profile";

type LocationNode = {
  id: string;
  nameEn: string;
  nameAm: string;
  children?: LocationNode[];
};

function findLocation(locations: LocationNode[], predicate: (location: LocationNode) => boolean): LocationNode | null {
  for (const location of locations) {
    if (predicate(location)) return location;
    const nested = findLocation(location.children ?? [], predicate);
    if (nested) return nested;
  }
  return null;
}

export function FinishRegistrationView({ returnTo = "/home" }: { returnTo?: string }) {
  const t = useTranslations();
  const router = useRouter();
  const isAuthenticated = useSyncExternalStore(subscribeAuthSession, getIsAuthenticated, getServerIsAuthenticated);
  const profile = useAccountProfile(isAuthenticated);
  const [locations, setLocations] = useState<LocationNode[]>([]);
  const [displayNameDraft, setDisplayName] = useState<string | null>(null);
  const [subcityId, setSubcityId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void getLocationTree().then((result) => setLocations(result as LocationNode[])).catch(() => setError("Unable to load locations."));
  }, []);

  const displayName = displayNameDraft ?? profile?.displayName ?? "";
  const addisAbaba = useMemo(
    () => findLocation(locations, (location) => /addis\s*ababa/i.test(location.nameEn)),
    [locations]
  );
  const subcities = addisAbaba?.children ?? [];

  async function finish() {
    if (!displayName.trim() || !subcityId || !addisAbaba) {
      setError("Enter your username and select your sub-city.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateAccountProfile({ displayName: displayName.trim(), cityId: addisAbaba.id, subcityId });
      router.replace(returnTo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to finish registration.");
    } finally {
      setBusy(false);
    }
  }

  if (!isAuthenticated) {
    router.replace(`/sign-in?mode=login&next=${encodeURIComponent(`/finish-registration?next=${encodeURIComponent(returnTo)}`)}`);
    return null;
  }

  return (
    <div className="mx-auto w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-elevation-1 sm:p-8">
      <h1 className="text-2xl font-semibold text-ink">Finish registration</h1>
      <p className="mt-2 text-sm text-ink-muted">Add your name and meetup area so your profile is complete.</p>
      <div className="mt-6 space-y-4">
        <Input label="Username" value={displayName} onChange={(event) => setDisplayName(event.target.value)} minLength={2} maxLength={100} required />
        <Select label="City" value={addisAbaba?.id ?? ""} disabled>
          {addisAbaba && <option value={addisAbaba.id}>Addis Ababa</option>}
        </Select>
        <Select label="Sub-city / area" value={subcityId} onChange={(event) => setSubcityId(event.target.value)} disabled={!addisAbaba} required>
          <option value="">Select a sub-city</option>
          {subcities.map((subcity) => <option key={subcity.id} value={subcity.id}>{subcity.nameEn}</option>)}
        </Select>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="button" fullWidth loading={busy} onClick={() => void finish()}>{t("sell.continue")}</Button>
      </div>
    </div>
  );
}
