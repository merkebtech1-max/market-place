"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { Container } from "@/components/layout/Container";
import { ButtonLink } from "@/components/ui/Button";
import { T } from "@/il8n/T";
import { getIsAuthenticated, getServerIsAuthenticated, subscribeAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

/** Guest acquisition hero: retained on desktop, hidden on mobile after sign-in. */
export function HomeHero() {
  const isAuthenticated = useSyncExternalStore(
    subscribeAuthSession,
    getIsAuthenticated,
    getServerIsAuthenticated
  );

  return (
    <section
      className={cn(
        "relative isolate overflow-hidden border-b border-border bg-ink",
        isAuthenticated && "hidden md:block"
      )}
    >
      <Image
        src="/hero.jpg"
        alt=""
        fill
        priority
        quality={90}
        sizes="100vw"
        className="object-cover object-[66%_18%] md:object-[62%_15%]"
      />
      <div className="absolute inset-0 bg-linear-to-t from-ink/35 via-transparent to-transparent md:bg-linear-to-r md:from-ink/30" aria-hidden />
      <Container className="relative flex min-h-[29rem] items-center px-3 py-6 md:min-h-[34rem] md:px-6 md:py-10">
        <div className="w-full max-w-md rounded-sheet bg-surface p-8 shadow-elevation-2 sm:p-10 md:ml-8">
          <h1 className="font-serif text-3xl font-bold leading-[1.12] text-ink sm:text-4xl">
            <T k="home.heroTitle" />
          </h1>
          <ButtonLink href="/sell" size="lg" className="mt-10 w-full">
            <T k="home.startSelling" />
          </ButtonLink>
          <ButtonLink href="/how-it-works" variant="link" size="lg" className="mt-5 w-full text-base font-medium no-underline hover:no-underline">
            <T k="home.learnHowItWorks" />
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
