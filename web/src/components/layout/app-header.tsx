"use client";

import Link from "next/link";
import { Container } from "@/components/layout/container";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/role-badge";

export function AppHeader() {
  const { user, logout } = useSession();

  if (!user) {
    return null;
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-sm">
      <Container className="flex flex-wrap items-center justify-between gap-3 py-2.5">
        <Link
          href="/products"
          className="group inline-flex items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span
            aria-hidden="true"
            className="inline-flex size-8 items-center justify-center rounded-md bg-brand font-mono text-[11px] font-semibold tracking-[0.06em] text-white"
          >
            UPC
          </span>
          <span className="text-sm font-semibold tracking-tight text-ink group-hover:text-steel">
            Catálogo de productos
          </span>
        </Link>

        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <span
            className="hidden max-w-[180px] truncate text-sm text-slate sm:inline"
            title={user.username}
          >
            {user.username}
          </span>
          <RoleBadge role={user.role} />
          <span aria-hidden="true" className="h-4 w-px bg-border" />
          <ThemeToggle />
          <Button variant="ghost" size="sm" onClick={logout}>
            Cerrar sesión
          </Button>
        </div>
      </Container>
    </header>
  );
}
