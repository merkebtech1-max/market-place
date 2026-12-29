"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { getAdminUsers, sendAdminAnnouncement } from "../queries";
import type { AdminUser, PageResponse } from "../types";

const emptyContent = { titleEn: "", titleAm: "", bodyEn: "", bodyAm: "" };
const inputClass = "mt-1 block w-full rounded-control border border-border bg-surface p-2 font-normal text-ink";
type Announcement = Parameters<typeof sendAdminAnnouncement>[0];

function UserPicker({ onSelect, close }: { onSelect: (user: AdminUser) => void; close: () => void }) {
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [result, setResult] = useState<PageResponse<AdminUser>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function findUsers(query: string, page: number) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setResult(await getAdminUsers(query, "ALL", "ALL", page));
      setSubmittedSearch(query);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t search for users.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open title="Choose a recipient" onOpenChange={(open) => { if (!open) close(); }}>
      <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void findUsers(search.trim(), 1); }}>
        <label className="min-w-40 flex-1 text-sm font-medium">
          Display name
          <input className={inputClass} value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <Button type="submit" loading={busy}>Search</Button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {result && (
        <div className="mt-4 space-y-3">
          {result.data.length === 0 ? <p className="text-sm text-ink-muted">No matching users.</p> : (
            <ul className="divide-y divide-border rounded-control border border-border">
              {result.data.map((user) => (
                <li key={user.id}>
                  <button type="button" disabled={busy} onClick={() => onSelect(user)} className="block w-full rounded-control p-3 text-left hover:bg-paper disabled:opacity-60">
                    <span className="block break-words text-sm font-medium">{user.displayName || "Unnamed user"}</span>
                    <span className="block break-all text-xs text-ink-muted">{user.id} · {user.status.toLowerCase()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {result.pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-ink-muted">Page {result.pagination.page} of {result.pagination.totalPages}</span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" disabled={busy || result.pagination.page <= 1} onClick={() => void findUsers(submittedSearch, result.pagination.page - 1)}>Previous</Button>
                <Button type="button" size="sm" variant="outline" disabled={busy || result.pagination.page >= result.pagination.totalPages} onClick={() => void findUsers(submittedSearch, result.pagination.page + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

export function AdminAnnouncements() {
  const [audience, setAudience] = useState<"USER" | "ALL">("USER");
  const [recipient, setRecipient] = useState<AdminUser>();
  const [content, setContent] = useState(emptyContent);
  const [picking, setPicking] = useState(false);
  const [pending, setPending] = useState<{ payload: Announcement; recipientLabel: string }>();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  function review() {
    setError("");
    setNotice("");
    const fields = {
      titleEn: content.titleEn.trim(),
      titleAm: content.titleAm.trim(),
      bodyEn: content.bodyEn.trim(),
      bodyAm: content.bodyAm.trim(),
    };
    if (Object.values(fields).some((value) => !value)) {
      setError("Enter the title and message in both languages.");
      return;
    }
    if (audience === "ALL") {
      setPending({ payload: { ...fields, audience }, recipientLabel: "All active users" });
    } else if (recipient) {
      setPending({ payload: { ...fields, audience, userId: recipient.id }, recipientLabel: recipient.displayName || recipient.id });
    } else {
      setError("Choose a recipient.");
    }
  }

  async function send() {
    if (!pending || sending.current) return;
    sending.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await sendAdminAnnouncement(pending.payload);
      setNotice(pending.payload.audience === "ALL"
        ? result.count === 0
          ? "No active users received this announcement."
          : `Announcement sent to ${result.count ?? 0} active ${result.count === 1 ? "user" : "users"}.`
        : `Announcement sent to ${pending.recipientLabel}.`);
      setContent(emptyContent);
      setPending(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Couldn’t send the announcement.");
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <div className="max-w-4xl space-y-4">
      {notice && <p role="status" className="rounded-control bg-success-soft p-3 text-sm text-ink">{notice} <Link href="/admin/audit-log" className="font-medium text-primary underline">Open audit log</Link></p>}
      <form className="space-y-5 rounded-card border border-border bg-surface p-4 sm:p-6" onSubmit={(event) => { event.preventDefault(); review(); }}>
        <label className="block max-w-xs text-sm font-medium">
          Audience
          <select className={inputClass} value={audience} onChange={(event) => setAudience(event.target.value as typeof audience)}>
            <option value="USER">One user</option>
            <option value="ALL">All active users</option>
          </select>
        </label>
        {audience === "USER" && (
          <div className="flex flex-wrap items-center gap-3 rounded-control bg-paper p-3">
            <Button type="button" variant="outline" size="sm" onClick={() => setPicking(true)}>{recipient ? "Change recipient" : "Choose recipient"}</Button>
            {recipient && <p className="min-w-0 break-words text-sm">{recipient.displayName || "Unnamed user"} <span className="block break-all text-xs text-ink-muted">{recipient.id}</span></p>}
          </div>
        )}
        <div className="grid gap-5 sm:grid-cols-2">
          {(["En", "Am"] as const).map((language) => (
            <fieldset key={language} className="min-w-0 space-y-3 rounded-control border border-border p-3">
              <legend className="px-1 text-sm font-semibold">{language === "En" ? "English" : "Amharic"}</legend>
              <label className="block text-sm font-medium">
                Title
                <input className={inputClass} value={content[`title${language}`]} maxLength={200} required onChange={(event) => setContent({ ...content, [`title${language}`]: event.target.value })} />
              </label>
              <label className="block text-sm font-medium">
                Message
                <textarea className={inputClass} value={content[`body${language}`]} maxLength={2000} rows={5} required onChange={(event) => setContent({ ...content, [`body${language}`]: event.target.value })} />
              </label>
            </fieldset>
          ))}
        </div>
        {error && !pending && <p role="alert" className="text-sm text-danger">{error}</p>}
        <Button type="submit">Review announcement</Button>
      </form>
      {picking && <UserPicker close={() => setPicking(false)} onSelect={(user) => { setRecipient(user); setError(""); setPicking(false); }} />}
      {pending && (
        <Dialog open title="Confirm announcement" onOpenChange={(open) => { if (!open && !busy) { setPending(undefined); setError(""); } }}
          footer={<>
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setPending(undefined); setError(""); }}>Back to editing</Button>
            <Button type="button" loading={busy} onClick={() => void send()}>{pending.payload.audience === "ALL" ? "Send to all active users" : "Send announcement"}</Button>
          </>}>
          <div className="space-y-3 text-sm">
            <p className="break-words">Recipient <strong>{pending.recipientLabel}</strong></p>
            {pending.payload.audience === "USER" && <p className="break-all text-xs text-ink-muted">{pending.payload.userId}</p>}
            {(["En", "Am"] as const).map((language) => (
              <div key={language} lang={language.toLowerCase()} className="rounded-control bg-paper p-3">
                <p className="break-words font-semibold">{pending.payload[`title${language}`]}</p>
                <p className="mt-1 whitespace-pre-wrap break-words">{pending.payload[`body${language}`]}</p>
              </div>
            ))}
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          </div>
        </Dialog>
      )}
    </div>
  );
}
