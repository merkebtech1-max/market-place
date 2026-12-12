"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { CheckIcon, ShieldIcon } from "@/components/ui/Icon";
import { getIsAuthenticated, getServerIsAuthenticated, subscribeAuthSession } from "@/lib/auth";
import { accountAvatarUrl, updateAccountProfile, useAccountProfile } from "../profile";

export function SettingsView() {
  const isAuthenticated = useSyncExternalStore(subscribeAuthSession, getIsAuthenticated, getServerIsAuthenticated);
  const profile = useAccountProfile(isAuthenticated);
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setBio(profile.bio ?? "");
  }, [profile]);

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
      await updateAccountProfile({ displayName, bio });
      setSaved(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save your profile.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return <div className="h-72 animate-pulse rounded-card bg-ink/5" />;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-ink">Profile settings</h1>
        <p className="mt-1 text-sm text-ink-muted">Manage how your marketplace profile appears to other people.</p>
      </div>

      {!profile.phone && (
        <section className="flex gap-4 rounded-card bg-primary-soft p-5">
          <ShieldIcon className="mt-0.5 h-6 w-6 shrink-0 text-primary" />
          <div>
            <h2 className="font-semibold text-ink">Add your phone number for extra security</h2>
            <p className="mt-1 max-w-2xl text-sm text-ink-muted">A phone number can help verify unusual account activity. It will not be displayed publicly.</p>
            <Button type="button" size="sm" className="mt-4" disabled>Add phone number</Button>
          </div>
        </section>
      )}

      <form onSubmit={submit} className="overflow-hidden rounded-card border border-border bg-surface">
        <div className="flex flex-col gap-5 border-b border-border p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-semibold text-ink">Your photo</h2>
            <p className="mt-1 text-sm text-ink-muted">Your current marketplace avatar</p>
          </div>
          <div className="flex items-center gap-4">
            <Avatar name={profile.displayName} src={accountAvatarUrl(profile.avatarKey)} size="lg" />
            <Button type="button" variant="outline" size="sm" disabled title="Photo uploads are not available yet">Choose photo</Button>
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

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border bg-ink/2 p-4">
          {error && <p className="mr-auto text-sm text-danger">{error}</p>}
          {saved && <p className="mr-auto flex items-center gap-1.5 text-sm text-success"><CheckIcon className="h-4 w-4" /> Profile saved</p>}
          <Button type="submit" loading={saving}>Save changes</Button>
        </div>
      </form>

      <section className="rounded-card border border-border bg-surface p-6">
        <h2 className="font-semibold text-ink">My location</h2>
        <p className="mt-2 text-sm text-ink-muted">Addis Ababa, Ethiopia</p>
      </section>
    </div>
  );
}
