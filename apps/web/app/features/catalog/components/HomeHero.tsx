"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { Container } from "@/components/layout/Container";
import { ButtonLink } from "@/components/ui/Button";
import { SearchIcon } from "@/components/ui/Icon";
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
        src="/hero.png"
        alt=""
        fill
        priority
        quality={90}
        sizes="100vw"
        className="object-cover object-[66%_18%] md:object-[62%_15%]"
      />
      <div className="absolute inset-0 bg-linear-to-t from-ink/35 via-transparent to-transparent md:bg-linear-to-r md:from-ink/30" aria-hidden />
      <Container className="relative flex min-h-[29rem] items-end px-3 py-4 md:min-h-[34rem] md:items-center md:px-6 md:py-10">
        <div className="w-full rounded-card bg-surface p-5 shadow-elevation-2 md:max-w-md md:rounded-sheet md:p-10">
          <h1 className="text-3xl font-bold leading-tight text-ink md:text-5xl">
            <T k="home.heroTitle" />
          </h1>
          <p className="mt-3 text-sm leading-6 text-ink-muted md:mt-4 md:max-w-sm md:text-base">
            <T k="home.heroSubtitle" />
          </p>
          <ButtonLink href="/search" size="lg" className="mt-5 w-full md:mt-7 md:max-w-xs">
            <SearchIcon className="h-5 w-5" />
            <T k="nav.search" />
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
