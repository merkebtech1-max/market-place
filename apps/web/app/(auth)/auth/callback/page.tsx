"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardBody } from "@/components/ui/Card";
import { loginWithGoogle } from "@/features/auth/actions";
import { GOOGLE_RETURN_TO_KEY } from "@/features/auth/components/GoogleLoginButton";
import { useTranslations } from "@/il8n/LanguageProvider";
import { saveAuthSession } from "@/lib/auth";
import { getSupabaseBrowserClient } from "@/lib/supabase";

export default function GoogleAuthCallbackPage() {
  const t = useTranslations();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function completeLogin() {
      try {
        const code = new URLSearchParams(window.location.search).get("code");
        if (!code) throw new Error(t("auth.googleFailed"));

        const { data, error: exchangeError } =
          await getSupabaseBrowserClient().auth.exchangeCodeForSession(code);
        if (exchangeError || !data.session?.access_token) {
          throw exchangeError ?? new Error(t("auth.googleFailed"));
        }

        const response = await loginWithGoogle(data.session.access_token);
        if (cancelled) return;

        saveAuthSession(response);
        const storedReturnTo =
          window.sessionStorage.getItem(GOOGLE_RETURN_TO_KEY) ?? "/home";
        window.sessionStorage.removeItem(GOOGLE_RETURN_TO_KEY);
        const returnTo =
          storedReturnTo.startsWith("/") && !storedReturnTo.startsWith("//")
            ? storedReturnTo
            : "/home";
        router.replace(returnTo);
      } catch (callbackError) {
        if (!cancelled) {
          setError(
            callbackError instanceof Error
              ? callbackError.message
              : t("auth.googleFailed"),
          );
        }
      }
    }

    void completeLogin();
    return () => {
      cancelled = true;
    };
  }, [router, t]);

  return (
    <Card className="w-full max-w-md">
      <CardBody className="space-y-4 p-6 text-center sm:p-8">
        <h1 className="text-xl font-bold text-ink">
          {error ? t("auth.googleFailed") : t("auth.googleCompleting")}
        </h1>
        {error && (
          <>
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
            <Link
              href="/sign-in"
              className="text-sm font-medium text-primary underline"
            >
              {t("auth.backToLogin")}
            </Link>
          </>
        )}
      </CardBody>
    </Card>
  );
}
