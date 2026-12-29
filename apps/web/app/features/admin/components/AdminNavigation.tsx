"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, BookmarkIcon, HomeIcon, InboxIcon, ShieldIcon, TagIcon, UserIcon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

const links = [
  { href: "/admin", label: "Overview", Icon: HomeIcon },
  { href: "/admin/moderation", label: "Moderation", Icon: ShieldIcon },
  { href: "/admin/users", label: "Users", Icon: UserIcon },
  { href: "/admin/reservations", label: "Reservations", Icon: BookmarkIcon },
  { href: "/admin/revenue", label: "Revenue", Icon: TagIcon },
  { href: "/admin/announcements", label: "Announcements", Icon: BellIcon },
  { href: "/admin/audit-log", label: "Audit log", Icon: InboxIcon },
  { href: "/admin/pricing", label: "Pricing", Icon: TagIcon },
] as const;

export function AdminNavigation() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin navigation" className="grid grid-cols-4 gap-1 px-2 pb-2 sm:grid-cols-8 sm:px-4 md:grid-cols-1 md:px-3 md:py-4">
      {links.map(({ href, label, Icon }) => {
        const isCurrent = pathname === href;
        const isActive = isCurrent || (href !== "/admin" && pathname?.startsWith(`${href}/`));

        return (
          <Link
            key={href}
            href={href}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 py-1.5 text-center text-[11px] leading-tight transition-colors md:min-h-11 md:flex-row md:justify-start md:gap-3 md:px-3 md:py-2 md:text-left md:text-sm",
              isActive
                ? "bg-primary/10 font-semibold text-primary ring-1 ring-inset ring-primary/15"
                : "font-medium text-ink-muted hover:bg-paper hover:text-ink"
            )}
          >
            <Icon className="size-[18px] shrink-0" />
            {label}
            {isActive && <span aria-hidden="true" className="ml-auto hidden size-1.5 shrink-0 rounded-full bg-primary md:block" />}
          </Link>
        );
      })}
    </nav>
  );
}
