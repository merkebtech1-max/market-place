"use client";

import { Card, CardBody } from "@/components/ui/Card";
import { useTranslations } from "@/il8n/LanguageProvider";
import { GoogleLoginButton } from "./GoogleLoginButton";

export function LoginForm({ returnTo = "/dashboard" }: { returnTo?: string }) {
  const t = useTranslations();

  return (
    <Card className="w-full max-w-md">
      <CardBody className="space-y-5 p-6 sm:p-8">
        <div>
          <h1 className="text-2xl font-bold text-ink">{t("auth.title")}</h1>
          <p className="mt-1 text-sm text-ink-muted">{t("auth.googleHelp")}</p>
        </div>
        <GoogleLoginButton returnTo={returnTo} />
      </CardBody>
    </Card>
  );
}
