"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Container } from "@/components/layout/Container";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { ChevronLeftIcon, MapPinIcon, ShieldIcon } from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState } from "@/components/ui/EmptyState";
import { useLanguage } from "@/il8n/LanguageProvider";
import { cn, formatETB } from "@/lib/utils";
import { getConversation } from "../queries";
import { apiMessageToChat, encodeOfferMessage, encodeOfferResponse } from "../queries";
import { blockUser, getBlockedUsers, markThreadRead, sendThreadMessage, unblockUser } from "../action";
import { completeReservationCheckout } from "@/features/reservations/checkout";
import type { ChatMessage, Conversation } from "../types";

import { MeetupSheet } from "./MeetupSheet";
import { OfferSheet } from "./OfferSheet";
import { ReportSheet, type ReportTarget } from "./ReportSheet";

/** Quick replies (FR-T1) differ by role: buyers ask, sellers answer. */
const QUICK = {
  buying: ["available", "lastPrice", "whereMeet", "canMeet"],
  selling: ["yesAvailable", "priceFirm", "comeSee", "sold"],
} as const;

export function Thread({ id }: { id: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [convo, setConvo] = useState<Conversation | null | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const historyRef = useRef<HTMLUListElement>(null);
  const followLatest = useRef(true);
  const [meetupOpen, setMeetupOpen] = useState(false);
  const [report, setReport] = useState<{ target: ReportTarget; id: string }>();
  const [sending, setSending] = useState(false);
  const [messageError, setMessageError] = useState("");
  const [reserving, setReserving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);
  const wantsOffer = useSearchParams().get("offer") === "1";
  const [sheet, setSheet] = useState<{ mode: "offer" | "counter"; replaces?: string; lastCents?: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    getConversation(id).then((c) => {
      if (cancelled) return;
      setConvo(c);
      setMessages(c?.messages ?? []);
      if (c) {
        void markThreadRead(c.id).catch(() => undefined);
        void getBlockedUsers()
          .then((users) => { if (!cancelled) setBlocked(users.some((user) => user.id === c.peerId)); })
          .catch(() => undefined);
      }
      if (c?.role === "buying" && wantsOffer) setSheet({ mode: "offer" });
    }).catch((cause: unknown) => {
      if (cancelled) return;
      setMessageError(cause instanceof Error ? cause.message : t("chat.loadError"));
      setConvo(null);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    const history = historyRef.current;
    if (history && followLatest.current) history.scrollTop = history.scrollHeight;
  }, [messages.length]);

  const send = async (body: string) => {
    const text = body.trim();
    if (!text || !convo || sending || blocked) return;
    setSending(true);
    setMessageError("");
    try {
      const message = await sendThreadMessage(convo.id, text);
      followLatest.current = true;
      setMessages((current) => [...current, apiMessageToChat(message)]);
      setDraft("");
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Unable to send message.");
    } finally {
      setSending(false);
    }
  };

  const proposeMeetup = ({ place, when }: { place: string; when: string }) =>
    setMessages((m) => [
      ...m,
      { id: `u${m.length}`, mine: true, kind: "meetup", body: place, when, meetupStatus: "proposed", sentAt: new Date().toISOString() },
    ]);

  const acceptMeetup = (msgId: string) =>
    setMessages((m) => m.map((x) => (x.id === msgId ? { ...x, meetupStatus: "accepted" as const } : x)));

  const reserve = async () => {
    if (!convo || convo.role !== "buying" || blocked) return;
    setReserving(true);
    setMessageError("");
    try {
      await completeReservationCheckout(convo.listingId, convo.id);
      router.push("/reservations");
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : t("reservation.createError"));
    } finally {
      setReserving(false);
    }
  };

  const toggleBlock = async () => {
    if (!convo || blockBusy) return;
    setBlockBusy(true);
    setMessageError("");
    try {
      if (blocked) await unblockUser(convo.peerId);
      else await blockUser(convo.peerId);
      setBlocked((current) => !current);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Unable to update block status.");
    } finally {
      setBlockBusy(false);
    }
  };

  /** Sends a new offer, or a counter that supersedes the pending one. */
  const sendOffer = async (cents: number) => {
    if (!convo || sending || blocked) return;
    const target = sheet?.replaces;
    const previousCents = messages.find((message) => message.id === target)?.offerCents;
    setSending(true);
    setMessageError("");
    try {
      const created = await sendThreadMessage(
        convo.id,
        encodeOfferMessage(cents, previousCents, target),
      );
      setMessages((current) => {
        const next = current.map((message) =>
          message.id === target ? { ...message, offerStatus: "countered" as const } : message,
        );
        next.push(apiMessageToChat(created));
        return next;
      });
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Unable to send offer.");
    } finally {
      setSending(false);
    }
  };

  const respond = async (msgId: string, status: "accepted" | "declined") => {
    if (!convo || sending || blocked) return;
    setSending(true);
    setMessageError("");
    try {
      const created = await sendThreadMessage(convo.id, encodeOfferResponse(msgId, status));
      setMessages((current) => [
        ...current.map((message) =>
          message.id === msgId ? { ...message, offerStatus: status } : message,
        ),
        apiMessageToChat(created),
      ]);
    } catch (error) {
      setMessageError(error instanceof Error ? error.message : "Unable to respond to offer.");
    } finally {
      setSending(false);
    }
  };

  if (convo === undefined) {
    return (
      <Container className="max-w-2xl space-y-3 px-3 py-4">
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="ml-auto h-10 w-1/2" />
      </Container>
    );
  }
  if (convo === null) {
    return (
      <Container className="max-w-2xl px-3 py-10">
        <EmptyState
          title={t("chat.notFound")}
          body={messageError || undefined}
          action={
            <Link href="/messages" className="text-sm font-medium text-primary">
              {t("chat.title")}
            </Link>
          }
        />
      </Container>
    );
  }

  function reportMessage(message: ChatMessage) {
    return !message.mine && message.kind !== "meetup" && (
      <button type="button" onClick={() => setReport({ target: "message", id: message.id })}
        className="mt-1 inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-2 hover:underline">
        {t("report.messageCta")}
      </button>
    );
  }

  return (
    <Container className="flex min-h-0 max-w-3xl flex-1 flex-col overflow-hidden bg-surface px-0 sm:border-x sm:border-border">
      <div className="flex shrink-0 items-center gap-2 border-b border-border bg-surface px-3 py-1">
        <Link href="/messages" aria-label={t("chat.back")} className="tap-target flex items-center">
          <ChevronLeftIcon className="h-5 w-5" />
        </Link>
        <Avatar name={convo.peerName} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{convo.peerName}</p>
          <p className="truncate text-xs text-ink-muted">
            {convo.listingTitle} · {formatETB(convo.listingPriceCents, locale)}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setMeetupOpen(true)} aria-label={t("meetup.title")}>
          <MapPinIcon className="h-4 w-4" />
          <span className="hidden sm:inline">{t("meetup.short")}</span>
        </Button>
        <details className="relative shrink-0">
          <summary className="grid min-h-11 min-w-11 cursor-pointer list-none place-items-center rounded-control text-lg hover:bg-paper" aria-label={t("chat.options")}>⋯</summary>
          <div className="absolute right-0 top-full z-10 grid min-w-44 rounded-control border border-border bg-surface p-1 shadow-elevation-2">
            <Button variant="ghost" size="sm" className="justify-start" onClick={() => setReport({ target: "user", id: convo.peerId })}>{t("report.userCta")}</Button>
            {convo.role === "buying" && <Button variant="ghost" size="sm" className="justify-start" onClick={() => setReport({ target: "listing", id: convo.listingId })}>{t("report.listingCta")}</Button>}
            <Button variant="ghost" size="sm" className="justify-start" loading={blockBusy} onClick={toggleBlock}>{blocked ? "Unblock" : "Block"}</Button>
          </div>
        </details>
      </div>
      {convo.role === "buying" && (
        <div className="shrink-0 border-b border-border px-3 py-1">
          <Button size="sm" variant="outline" onClick={reserve} loading={reserving} disabled={blocked}>{t("reservation.reserve")}</Button>
        </div>
      )}
      <ul ref={historyRef} onScroll={(event) => {
        const history = event.currentTarget;
        followLatest.current = history.scrollHeight - history.scrollTop - history.clientHeight < 80;
      }} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain bg-paper/40 px-3 py-3 sm:px-5" aria-live="polite">
      <li className="flex shrink-0 items-start gap-2 rounded-control bg-primary-soft px-3 py-2 text-xs text-ink">
        <ShieldIcon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        {t("chat.safety")}
      </li>
        {messages.map((m) =>
          m.kind === "system" ? (
            <li key={m.id} className="self-center rounded-control bg-ink/5 px-3 py-1 text-center text-xs text-ink-muted">
              <p className="break-words">{m.body}</p>
              {reportMessage(m)}
            </li>
          ) : m.kind === "meetup" ? (
            <li
              key={m.id}
              className={cn(
                "w-[85%] rounded-card border border-primary/30 bg-surface p-3 sm:w-80",
                m.mine ? "self-end" : "self-start"
              )}
            >
              <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                <MapPinIcon className="h-4 w-4" />
                {t("meetup.proposal")}
              </p>
              <p className="mt-1 text-sm font-semibold text-ink">{m.body}</p>
              <p className="mb-2 text-xs text-ink-muted">{m.when ? new Date(m.when).toLocaleString(locale === "am" ? "am-ET" : "en") : ""}</p>
              {m.meetupStatus === "proposed" && !m.mine ? (
                <Button size="sm" onClick={() => acceptMeetup(m.id)}>
                  {t("chat.accept")}
                </Button>
              ) : (
                <span className="text-xs font-semibold text-primary">
                  {t(m.meetupStatus === "accepted" ? "meetup.accepted" : "meetup.waiting")}
                </span>
              )}
            </li>
          ) : m.kind === "offer" ? (
            <li
              key={m.id}
              className={cn(
                "w-[85%] rounded-card border sm:w-80 border-border bg-surface p-3",
                m.mine ? "self-end" : "self-start"
              )}
            >
              <p className="text-xs font-medium text-ink-muted">{t("chat.offer")}</p>
              <p className="text-lg font-bold text-ink">{formatETB(m.offerCents ?? 0, locale)}</p>
              {m.previousCents !== undefined && (
                <p className="text-xs text-ink-muted">
                  {t("chat.wasOffer", { amount: formatETB(m.previousCents, locale) })}
                </p>
              )}
              <p className="mb-2 text-xs text-ink-muted">{t("chat.noPayment")}</p>
              {m.offerStatus === "pending" && !m.mine ? (
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => respond(m.id, "accepted")}>
                    {t("chat.accept")}
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => respond(m.id, "declined")}>
                    {t("chat.decline")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setSheet({ mode: "counter", replaces: m.id, lastCents: m.offerCents })}
                  >
                    {t("chat.counter")}
                  </Button>
                </div>
              ) : (
                <span className="text-xs font-semibold text-primary">
                  {t(`chat.status.${m.offerStatus ?? "pending"}`)}
                </span>
              )}
              {reportMessage(m)}
            </li>
          ) : (
            <li
              key={m.id}
              className={cn(
                "max-w-[80%] rounded-card px-3 py-2 text-sm sm:max-w-[65%] sm:text-base",
                m.mine ? "self-end bg-primary text-white" : "self-start bg-ink/6 text-ink"
              )}
            >
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              {reportMessage(m)}
            </li>
          )
        )}
      </ul>

      <div className="shrink-0 border-t border-border bg-surface px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {messageError && <p role="alert" className="mb-2 text-sm text-danger">{messageError}</p>}
        <div className="mb-2 flex gap-2 overflow-x-auto">
          {convo.role === "buying" && (
            <button
              onClick={() => setSheet({ mode: "offer" })}
              className="tap-target shrink-0 rounded-full bg-primary px-3 text-xs font-medium text-white"
            >
              {t("chat.makeOffer")}
            </button>
          )}
          {QUICK[convo.role].map((k) => (
            <button
              key={k}
              onClick={() => send(t(`chat.quick.${k}`))}
              disabled={blocked}
              className="tap-target shrink-0 rounded-full border border-border px-3 text-xs text-ink hover:bg-primary-soft"
            >
              {t(`chat.quick.${k}`)}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
          className="flex gap-2"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t("chat.placeholder")}
            aria-label={t("chat.placeholder")}
            disabled={blocked}
            className="h-11 min-w-0 flex-1 rounded-control border border-border bg-surface px-3 text-base focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <Button type="submit" disabled={!draft.trim() || sending || blocked} loading={sending}>
            {t("chat.send")}
          </Button>
        </form>
      </div>
      <MeetupSheet open={meetupOpen} onOpenChange={setMeetupOpen} onSubmit={proposeMeetup} />
      {report && <ReportSheet
        open
        onOpenChange={(open) => { if (!open) setReport(undefined); }}
        defaultTarget={report.target}
        targetIds={{ [report.target]: report.id }}
      />}
      <OfferSheet
        key={`${sheet?.mode}-${sheet?.replaces}`}
        open={sheet !== null}
        onOpenChange={(o) => !o && setSheet(null)}
        mode={sheet?.mode ?? "offer"}
        listPriceCents={convo.listingPriceCents}
        lastOfferCents={sheet?.lastCents}
        onSubmit={sendOffer}
      />
    </Container>
  );
}
