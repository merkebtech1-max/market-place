"use client";

import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/Button";
import { useTranslations } from "@/il8n/LanguageProvider";
import { getPickupPhone } from "../api";

export function CallSeller({ threadId }: { threadId: string }) {
  const t = useTranslations();
  const [phone, setPhone] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getPickupPhone(threadId)
      .then((number) => { if (active) setPhone(number); })
      .catch(() => undefined);
    return () => { active = false; };
  }, [threadId]);

  if (!phone) return null;

  return (
    <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`tel:${phone}`}>
      {t("sellerPhone.call")}
    </a>
  );
}
