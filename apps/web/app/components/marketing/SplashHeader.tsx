"use client";

import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { LogInIcon } from "@/components/ui/Icon";
import { useTranslations } from "@/il8n/LanguageProvider";

/** Minimal nav for the splash page — the platform name plus a single Sign in button, nothing else. */
export function SplashHeader() {
  const t = useTranslations();

  return (
    <header className="flex h-12 min-w-0 items-center justify-between gap-2 px-3 sm:h-14 sm:px-6">
      <Link href="/" className="flex min-w-0 shrink items-center gap-2 font-bold text-primary">
        <Image
          src="/image/logo.png"
          alt=""
          width={92}
          height={40}
          className="h-9 w-[82px] shrink-0 object-contain"
        />
      </Link>
      <ButtonLink href="/sign-in?mode=login" size="sm" className="shrink-0 px-2.5 sm:px-3">
        <LogInIcon className="h-4 w-4" />
        {t("header.signIn")}
      </ButtonLink>
    </header>
  );
}
