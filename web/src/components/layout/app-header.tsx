"use client";

import Link from "next/link";
import { Container } from "@/components/layout/container";
import { useSession } from "@/components/session/session-provider";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/ui/role-badge";

export function AppHeader() {
  const { user, logout } = useSession();

  if (!user) {
    return null;
  }

  return (
    <header className="border-b border-mist bg-surface">
      <Container className="flex flex-wrap items-center justify-between gap-3 py-3">
        <Link
          href="/products"
          className="text-base font-semibold tracking-tight text-ink hover:text-steel focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel"
        >
          Catálogo UPC
        </Link>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
          <span
            className="max-w-[190px] truncate font-mono text-xs text-slate sm:max-w-none"
            title={user.username}
          >
            {user.username}
          </span>
          <RoleBadge role={user.role} />
          <Button variant="secondary" onClick={logout}>
            Cerrar sesión
          </Button>
        </div>
      </Container>
    </header>
  );
}
