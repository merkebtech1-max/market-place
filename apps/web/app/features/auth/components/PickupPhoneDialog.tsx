"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useTranslations } from "@/il8n/LanguageProvider";
import { confirmPickupPhone } from "../profile";
import { normalizeEthiopianPhone, PhoneInput } from "./PhoneInput";

export function PickupPhoneDialog({ initialPhone, onClose, onConfirmed }: {
  initialPhone?: string | null;
  onClose: () => void;
  onConfirmed: () => void;
}) {
  const t = useTranslations();
  const [phone, setPhone] = useState(initialPhone?.replace(/^\+251/, "") ?? "");
  const [reviewing, setReviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (!reviewing) {
      setReviewing(true);
      return;
    }
    setBusy(true);
    try {
      await confirmPickupPhone(normalizeEthiopianPhone(phone));
      onConfirmed();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("sellerPhone.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={() => { if (!busy) onClose(); }} title={t(initialPhone ? "sellerPhone.editTitle" : "sellerPhone.title")}>
      <form className="space-y-4" onSubmit={submit}>
        {reviewing ? (
          <div>
            <p className="text-sm text-ink-muted">{t("sellerPhone.confirmQuestion")}</p>
            <p className="mt-2 text-xl font-semibold tabular-nums" dir="ltr">{normalizeEthiopianPhone(phone)}</p>
          </div>
        ) : (
          <>
            <p className="text-sm text-ink-muted">{t("sellerPhone.required")}</p>
            <PhoneInput value={phone} onChange={setPhone} label={t("sellerPhone.number")} />
          </>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          {reviewing && (
            <Button type="button" variant="outline" className="flex-1" disabled={busy} onClick={() => {
              setReviewing(false);
              setError("");
            }}>
              {t("sellerPhone.edit")}
            </Button>
          )}
          <Button type="submit" className="flex-1" loading={busy}>
            {t(reviewing ? "sellerPhone.yes" : "sellerPhone.review")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
