import Image from "next/image";
import Link from "next/link";
import { LogOutIcon } from "@/components/ui/Icon";
import { AdminNavigation } from "@/features/admin/components/AdminNavigation";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-slate-50 md:grid md:grid-cols-[14rem_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)]">
      <header className="sticky top-0 z-20 border-b border-border bg-surface md:flex md:h-dvh md:flex-col md:overflow-y-auto md:border-r md:border-b-0">
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 md:border-b md:border-border md:px-5 md:py-5">
          <Link href="/admin" className="flex min-w-0 items-center gap-2.5 rounded-lg">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-paper">
              <Image src="/image/logo.png" alt="" width={30} height={30} className="object-contain" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight text-ink">Merkeb Market</span>
              <span className="block text-xs text-ink-muted">Administration</span>
            </span>
          </Link>
          <Link href="/" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-ink-muted hover:bg-paper hover:text-ink md:hidden">
            Marketplace <LogOutIcon className="size-4" />
          </Link>
        </div>
        <AdminNavigation />
        <div className="mt-auto hidden border-t border-border p-3 md:block">
          <Link href="/" className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium text-ink-muted hover:bg-paper hover:text-ink">
            Back to marketplace <LogOutIcon className="size-4 shrink-0" />
          </Link>
        </div>
      </header>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
